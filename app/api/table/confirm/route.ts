import { NextRequest, NextResponse } from 'next/server';
import { getRecentTableOrders, notifyTableOrder } from '@/lib/table-order';

export const dynamic = 'force-dynamic';

// 同じインスタンス内での二重通知防止（リロード対策）
const notified = new Set<string>();

// 決済完了画面から呼ぶ。支払い済みなら Telegram に通知。
export async function GET(req: NextRequest) {
  const k = req.nextUrl.searchParams.get('k') || '';
  if (!/^[0-9a-f]{16}$/.test(k)) return NextResponse.json({ status: 'invalid' }, { status: 400 });
  try {
    const order = (await getRecentTableOrders()).find((o) => o.token === k);
    if (!order) return NextResponse.json({ status: 'pending' });
    if (!notified.has(order.id)) {
      notified.add(order.id);
      await notifyTableOrder(order);
    }
    return NextResponse.json({ status: 'paid', table: order.table, items: order.items, total: order.total });
  } catch (e) {
    console.error('[table/confirm]', e);
    return NextResponse.json({ status: 'error' }, { status: 502 });
  }
}
