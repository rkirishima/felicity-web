// 管理者用の下見。取引先のパスワードなしで、その先の注文画面を開く。
// URL の鍵（wholesale_accounts.preview_token）で守り、
// 注文ボタンは無効（WholesaleOrder の preview）。
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serviceClient } from '@/app/lib/wholesale-server';
import { verifyPreviewToken } from '@/lib/wholesale-application';
import { WholesaleOrder } from '../WholesaleOrder';
import { loadWholesaleAccount } from '../order/load-account';

export const metadata: Metadata = {
  title: '業販 下見 | FELICITY COFFEE ROASTERS',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: 'no-referrer',
};

export const dynamic = 'force-dynamic';

export default async function WholesalePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; t?: string }>;
}) {
  const { code, t } = await searchParams;
  if (!code || !t) notFound();

  const supabase = serviceClient();
  const { data: keyRow } = await supabase
    .from('wholesale_accounts')
    .select('preview_token')
    .eq('code', code)
    .maybeSingle();
  if (!verifyPreviewToken(keyRow?.preview_token, t)) notFound();

  const loaded = await loadWholesaleAccount(supabase, code);
  if (!loaded) notFound();

  return (
    <>
      <div className="bg-[#2E4A3E] text-[#F4EFE4] text-center text-[12px] font-mono tracking-[0.08em] py-2 px-4">
        管理者の下見：{loaded.account.company}（{loaded.account.code}）の注文画面 — 注文は送信されません
      </div>
      <WholesaleOrder preview account={{ ...loaded.account, firstOrder: false }} />
    </>
  );
}
