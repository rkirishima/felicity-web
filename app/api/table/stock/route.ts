import { NextResponse } from 'next/server';
import { getRemaining } from '@/lib/table-order';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ remaining: await getRemaining() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[table/stock]', e);
    return NextResponse.json({ remaining: {} });
  }
}
