'use client';

import { useEffect, useState } from 'react';
import { tableLabel } from '@/lib/table-labels';

type Res = { status: string; items?: { name: string; qty: number }[]; total?: number };

export default function Done({ t, k }: { t: string; k: string }) {
  const [res, setRes] = useState<Res | null>(null);

  useEffect(() => {
    let tries = 0;
    let stop = false;
    const poll = async () => {
      try {
        const d: Res = await (await fetch(`/api/table/confirm?k=${encodeURIComponent(k)}`)).json();
        if (stop) return;
        if (d.status === 'paid') return setRes(d);
        setRes(d);
      } catch {}
      if (++tries < 10 && !stop) setTimeout(poll, 2000);
    };
    poll();
    return () => { stop = true; };
  }, [k]);

  const paid = res?.status === 'paid';
  return (
    <main style={{ minHeight: '100vh', background: '#F6F3EE', color: '#3B4248', padding: 28, fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
      <div style={{ fontSize: 18, letterSpacing: 3, fontWeight: 600, marginTop: 40 }}>FELICITY</div>
      <div style={{ fontSize: 52, marginTop: 40 }}>{paid ? '☕️' : '…'}</div>
      <h1 style={{ fontSize: 20, marginTop: 16 }}>{paid ? 'ご注文を受け付けました' : 'お支払いを確認しています'}</h1>
      <p style={{ color: '#8A9096', fontSize: 14 }}>{tableLabel(t)}までお持ちします。少々お待ちください。</p>
      {paid && res?.items && (
        <div style={{ background: '#fff', borderRadius: 14, padding: 16, margin: '24px auto', maxWidth: 360, textAlign: 'left', fontSize: 15 }}>
          {res.items.map((i, n) => <div key={n}>{i.name} ×{i.qty}</div>)}
          <div style={{ borderTop: '1px solid #E4E1DB', marginTop: 10, paddingTop: 10, fontWeight: 600 }}>¥{(res.total || 0).toLocaleString('ja-JP')}</div>
        </div>
      )}
      <a href={`/table?t=${encodeURIComponent(t)}`} style={{ display: 'inline-block', marginTop: 24, padding: '12px 28px', borderRadius: 999, background: '#A9C7DD', color: '#3B4248', textDecoration: 'none' }}>
        追加で注文する
      </a>
    </main>
  );
}
