import type { Metadata } from 'next';
import Done from './Done';

export const metadata: Metadata = { title: 'ご注文ありがとうございます', robots: { index: false, follow: false } };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  return <Done t={typeof sp.t === 'string' ? sp.t : ''} k={typeof sp.k === 'string' ? sp.k : ''} />;
}
