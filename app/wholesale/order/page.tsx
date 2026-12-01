import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { WHOLESALE_COOKIE, verifySession } from '@/app/lib/wholesale-auth';
import { isFirstOrder } from '@/app/lib/wholesale-server';
import { WholesaleOrder } from '../WholesaleOrder';
import { loadWholesaleAccount } from './load-account';

import type { Metadata } from 'next';

// 取引先専用。検索には出さない。
export const metadata: Metadata = {
  title: '業販ご注文 | FELICITY COFFEE ROASTERS',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

// Reads a session cookie and per-account pricing — never cache this page.
export const dynamic = 'force-dynamic';

export default async function WholesalePage() {
  const cookieStore = await cookies();
  const session = await verifySession(cookieStore.get(WHOLESALE_COOKIE)?.value);
  if (!session) redirect('/wholesale/login');

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const loaded = await loadWholesaleAccount(supabase, session.code);

  // Deactivated or deleted between sign-in and now — drop them back to login
  // rather than serving a price sheet they no longer have access to.
  if (!loaded || !loaded.active) redirect('/wholesale/login');

  // 初期パスワードのままでは注文させない。取引先自身のパスワードに変えてもらう。
  if (loaded.mustChangePassword) redirect('/wholesale/password');

  const { account } = loaded;
  return <WholesaleOrder account={{ ...account, firstOrder: await isFirstOrder(supabase, account.code) }} />;
}
