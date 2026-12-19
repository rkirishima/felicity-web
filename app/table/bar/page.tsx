import type { Metadata } from 'next';
import Bar from './Bar';

export const metadata: Metadata = { title: 'テーブル注文ボード', robots: { index: false, follow: false } };

export default function Page() {
  return <Bar />;
}
