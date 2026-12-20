import type { Metadata } from 'next';
import TableMenu from './TableMenu';

export const metadata: Metadata = { title: 'テーブルオーダー', robots: { index: false, follow: false } };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const t = typeof sp.t === 'string' ? sp.t.replace(/[^0-9A-Za-z]/g, '').slice(0, 4) : '';
  return <TableMenu initialTable={t} />;
}
