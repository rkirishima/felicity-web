import { NextResponse } from 'next/server';
import { getRecentTableOrders } from '@/lib/table-order';

export const dynamic = 'force-dynamic';

// バー用ボード（支払い済みのテーブル注文一覧）
export async function GET() {
  try {
    return NextResponse.json(
      { orders: await getRecentTableOrders(), serverTime: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    console.error('[table/orders]', e);
    return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  }
}
