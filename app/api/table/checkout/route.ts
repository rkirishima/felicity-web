import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { sq, getRemaining } from '@/lib/table-order';
import { resolveKey } from '@/lib/event-menu';
import { tableLabel } from '@/lib/table-labels';

export const dynamic = 'force-dynamic';

// テーブル注文 → Square Payment Link を作ってURLを返す
export async function POST(req: NextRequest) {
  try {
    const { table, items, name, email } = (await req.json()) as {
      table?: string;
      name?: string;
      email?: string;
      items?: { key: string; qty: number }[];
    };
    const t = String(table || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 4);
    if (!t) return NextResponse.json({ error: 'テーブル番号がありません' }, { status: 400 });
    if (!items?.length) return NextResponse.json({ error: '商品が選ばれていません' }, { status: 400 });

    // イベントメニューに載っているものだけ受け付ける
    const lines = items
      .map((i) => ({ r: resolveKey(String(i.key)), qty: Math.min(Math.max(Math.floor(i.qty || 0), 0), 20) }))
      .filter((i): i is { r: NonNullable<ReturnType<typeof resolveKey>>; qty: number } => !!i.r && i.qty > 0);
    // 残り杯数チェック
    const remaining = await getRemaining().catch(() => ({} as Record<string, number>));
    for (const { r, qty } of lines) {
      const left = remaining[r.item.id];
      if (left !== undefined && qty > left) {
        return NextResponse.json(
          { error: left === 0 ? `${r.item.name}は売り切れました` : `${r.item.name}は残り${left}杯です` },
          { status: 409 }
        );
      }
    }
    if (!lines.length) return NextResponse.json({ error: '商品が無効です' }, { status: 400 });

    const who = String(name || '').replace(/[\r\n｜|]/g, ' ').trim().slice(0, 20);
    const note = who ? `${tableLabel(t)}｜${who}` : tableLabel(t);
    const buyerEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')) ? String(email).slice(0, 100) : '';
    const token = randomUUID().replace(/-/g, '').slice(0, 16);
    const origin = req.nextUrl.origin;

    // ticket_name → KDS（felicity-kds）の「席」欄に出る
    const ticketName = (who ? `${tableLabel(t)} ${who}` : tableLabel(t)).slice(0, 30);
    const build = (withTicket: boolean, withEmail: boolean) => ({
      idempotency_key: randomUUID(),
      order: {
        location_id: process.env.SQUARE_LOCATION_ID,
        reference_id: `TBL${t}-${token}`,
        ...(withTicket && { ticket_name: ticketName }),
        line_items: lines.map(({ r, qty }) => {
          // HOT/ICE はメモの先頭に【】で（カタログ商品は名前を変えられないため）
          const temp = r.option && r.item.options!.length > 1 ? `【${r.option.label}】` : '';
          return r.square
            ? { catalog_object_id: r.square, quantity: String(qty), note: temp + note }
            : {
                name: r.label,
                quantity: String(qty),
                base_price_money: { amount: r.price, currency: 'JPY' },
                note,
              };
        }),
      },
      ...(withEmail && buyerEmail && { pre_populated_data: { buyer_email: buyerEmail } }),
      checkout_options: {
        redirect_url: `${origin}/table/done?t=${encodeURIComponent(t)}&k=${token}`,
        ask_for_shipping_address: false,
      },
    });

    // 失敗したら、メール → チケット名 の順に外して再試行（注文自体は必ず通す）
    let data: any;
    let lastErr: unknown;
    const attempts: [boolean, boolean][] = buyerEmail
      ? [[true, true], [true, false], [false, false]]
      : [[true, false], [false, false]];
    for (const [t2, e2] of attempts) {
      try {
        data = await sq('/online-checkout/payment-links', build(t2, e2));
        break;
      } catch (e) {
        lastErr = e;
        console.warn('[table/checkout] retry', { ticket: t2, email: e2 }, e);
      }
    }
    if (!data) throw lastErr;

    const url = data.payment_link?.url;
    if (!url) throw new Error('no payment link url');
    return NextResponse.json({ url });
  } catch (e: any) {
    console.error('[table/checkout]', e);
    return NextResponse.json({ error: '決済ページを作れませんでした。スタッフにお声がけください。' }, { status: 502 });
  }
}
