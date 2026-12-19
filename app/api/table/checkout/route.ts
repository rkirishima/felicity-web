import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getDrinkMenu, sq } from '@/lib/table-order';
import { tableLabel } from '@/lib/table-labels';

export const dynamic = 'force-dynamic';

// テーブル注文 → Square Payment Link を作ってURLを返す
export async function POST(req: NextRequest) {
  try {
    const { table, items, name } = (await req.json()) as {
      table?: string;
      name?: string;
      items?: { variationId: string; qty: number }[];
    };
    const t = String(table || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 4);
    if (!t) return NextResponse.json({ error: 'テーブル番号がありません' }, { status: 400 });
    if (!items?.length) return NextResponse.json({ error: '商品が選ばれていません' }, { status: 400 });

    // メニューに載っているバリエーションだけ受け付ける
    const menu = await getDrinkMenu();
    const allowed = new Set(menu.flatMap((m) => m.variations.map((v) => v.id)));
    const lines = items
      .filter((i) => allowed.has(i.variationId))
      .map((i) => ({ id: i.variationId, qty: Math.min(Math.max(Math.floor(i.qty || 0), 0), 20) }))
      .filter((i) => i.qty > 0);
    if (!lines.length) return NextResponse.json({ error: '商品が無効です' }, { status: 400 });

    const who = String(name || '').replace(/[\r\n｜|]/g, ' ').trim().slice(0, 20);
    const note = who ? `${tableLabel(t)}｜${who}` : tableLabel(t);
    const token = randomUUID().replace(/-/g, '').slice(0, 16);
    const origin = req.nextUrl.origin;

    // ticket_name → KDS（felicity-kds）の「席」欄に出る
    const ticketName = (who ? `${tableLabel(t)} ${who}` : tableLabel(t)).slice(0, 30);
    const build = (withTicket: boolean) => ({
      idempotency_key: randomUUID(),
      order: {
        location_id: process.env.SQUARE_LOCATION_ID,
        reference_id: `TBL${t}-${token}`,
        ...(withTicket && { ticket_name: ticketName }),
        line_items: lines.map((l) => ({
          catalog_object_id: l.id,
          quantity: String(l.qty),
          note,
        })),
      },
      checkout_options: {
        redirect_url: `${origin}/table/done?t=${encodeURIComponent(t)}&k=${token}`,
        ask_for_shipping_address: false,
      },
    });

    let data;
    try {
      data = await sq('/online-checkout/payment-links', build(true));
    } catch (e) {
      // ticket_name が受け付けられない場合でも注文は通す
      console.warn('[table/checkout] retry without ticket_name', e);
      data = await sq('/online-checkout/payment-links', build(false));
    }

    const url = data.payment_link?.url;
    if (!url) throw new Error('no payment link url');
    return NextResponse.json({ url });
  } catch (e: any) {
    console.error('[table/checkout]', e);
    return NextResponse.json({ error: '決済ページを作れませんでした。スタッフにお声がけください。' }, { status: 502 });
  }
}
