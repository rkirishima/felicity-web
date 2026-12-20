import { NextResponse } from 'next/server';
import { getDrinkMenu } from '@/lib/table-order';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ items: await getDrinkMenu() });
  } catch (e: any) {
    console.error('[table/menu]', e);
    return NextResponse.json({ error: 'menu_unavailable' }, { status: 502 });
  }
}
