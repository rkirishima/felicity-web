// テーブルQRオーダー（2階席など）— Square Payment Link で決済し、
// 売上は Square のカタログ商品として POS に記録される。
// 判別は order.reference_id = "TBL<table>-<token>"。

import { tableLabel } from './table-labels';

const SQ_BASE = 'https://connect.squareup.com/v2';
const SQ_VERSION = '2025-10-16';

// Square「ドリンク」カテゴリ
export const DRINK_CATEGORY_ID = 'PV3JKETU75SXGQNXUBFI4ESE';

export type MenuVariation = { id: string; name: string; price: number };
export type MenuItem = { id: string; name: string; description: string; variations: MenuVariation[] };

export async function sq(path: string, body?: object) {
  const res = await fetch(`${SQ_BASE}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${process.env.SQUARE_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      'Square-Version': SQ_VERSION,
    },
    ...(body && { body: JSON.stringify(body) }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Square ${path} → ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
  }
  return data;
}

let menuCache: { items: MenuItem[]; time: number } | null = null;
const MENU_TTL = 3 * 60 * 1000;

// Square のドリンクカテゴリをそのままメニューにする（Squareで編集すれば反映）
export async function getDrinkMenu(): Promise<MenuItem[]> {
  if (menuCache && Date.now() - menuCache.time < MENU_TTL) return menuCache.items;
  const locationId = process.env.SQUARE_LOCATION_ID;
  const items: MenuItem[] = [];
  let cursor: string | undefined;
  do {
    const data = await sq('/catalog/list?types=ITEM' + (cursor ? `&cursor=${cursor}` : ''));
    for (const obj of data.objects || []) {
      const d = obj.item_data;
      if (!d || obj.is_deleted || d.is_archived) continue;
      const cats: string[] = (d.categories || []).map((c: { id: string }) => c.id);
      if (!cats.includes(DRINK_CATEGORY_ID)) continue;
      if (locationId && !obj.present_at_all_locations && !(obj.present_at_location_ids || []).includes(locationId)) continue;
      const variations: MenuVariation[] = (d.variations || [])
        .filter((v: any) => v.item_variation_data?.price_money?.amount > 0)
        .map((v: any) => ({
          id: v.id,
          name: v.item_variation_data.name || '',
          price: Number(v.item_variation_data.price_money.amount),
        }));
      if (variations.length === 0) continue;
      items.push({ id: obj.id, name: d.name.trim(), description: d.description_plaintext || '', variations });
    }
    cursor = data.cursor;
  } while (cursor);
  menuCache = { items, time: Date.now() };
  return items;
}

export type TableOrder = {
  id: string;
  table: string;
  token: string;
  name: string;
  createdAt: string;
  paid: boolean;
  total: number;
  items: { name: string; qty: number }[];
};

export function parseRef(ref?: string): { table: string; token: string } | null {
  const m = /^TBL([^-]{1,8})-(.+)$/.exec(ref || '');
  return m ? { table: m[1], token: m[2] } : null;
}

// 直近12時間のテーブル注文（支払い済みのみ）
export async function getRecentTableOrders(): Promise<TableOrder[]> {
  const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
  const data = await sq('/orders/search', {
    location_ids: [process.env.SQUARE_LOCATION_ID],
    query: {
      filter: {
        state_filter: { states: ['OPEN', 'COMPLETED'] },
        date_time_filter: { created_at: { start_at: since } },
      },
      sort: { sort_field: 'CREATED_AT', sort_order: 'DESC' },
    },
    limit: 200,
  });
  const out: TableOrder[] = [];
  for (const o of data.orders || []) {
    const ref = parseRef(o.reference_id);
    if (!ref) continue;
    const paid = (o.tenders || []).length > 0 || o.state === 'COMPLETED';
    if (!paid) continue;
    out.push({
      id: o.id,
      table: ref.table,
      token: ref.token,
      name: String(o.line_items?.[0]?.note || '').split('｜')[1] || '',
      createdAt: o.created_at,
      paid,
      total: Number(o.total_money?.amount || 0),
      items: (o.line_items || []).map((li: any) => {
        const temp = /^【(.+?)】/.exec(li.note || '')?.[1];
        return { name: temp ? `${li.name}（${temp}）` : li.name, qty: parseInt(li.quantity, 10) || 1 };
      }),
    });
  }
  return out;
}

// Telegram（注文グループ）へ。失敗しても投げない。
export async function notifyTableOrder(o: TableOrder): Promise<void> {
  const token = process.env.TELEGRAM_ORDERS_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ORDERS_CHAT_ID;
  if (!token || !chatId) return;
  const text = [
    `🥤 テーブル注文【${tableLabel(o.table)}】${o.name ? ` ${o.name}さん` : ''}`,
    '',
    ...o.items.map((i) => `・${i.name} ×${i.qty}`),
    '',
    `¥${o.total.toLocaleString('ja-JP')}（決済済み）`,
  ].join('\n');
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (e) {
    console.error('[table-order] telegram failed', e);
  }
}

import { EVENT_MENU, STOCK_LIMITS } from './event-menu';

// 残り杯数（制限のある商品だけ）
export async function getRemaining(): Promise<Record<string, number>> {
  const ids = Object.keys(STOCK_LIMITS);
  if (!ids.length) return {};
  const orders = await getRecentTableOrders();
  const out: Record<string, number> = {};
  for (const id of ids) {
    const { limit, since } = STOCK_LIMITS[id];
    const name = EVENT_MENU.find((m) => m.id === id)?.name;
    let sold = 0;
    for (const o of orders) {
      if (new Date(o.createdAt) < new Date(since)) continue;
      for (const it of o.items) if (name && it.name.startsWith(name)) sold += it.qty;
    }
    out[id] = Math.max(0, limit - sold);
  }
  return out;
}
