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
    <main style={{ minHeight: '100vh', background: '#FAFAF8', color: '#111', padding: 28, fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif', textAlign: 'center' }}>
      <div style={{ fontFamily: 'Futura, "Century Gothic", Helvetica, sans-serif', fontSize: 13, letterSpacing: 6, marginTop: 40 }}>FELICITY</div>
      <div style={{ fontFamily: 'Futura, "Century Gothic", Helvetica, sans-serif', fontSize: 30, marginTop: 64 }}>{paid ? 'Thank you.' : '…'}</div>
      <h1 style={{ fontSize: 15, fontWeight: 400, marginTop: 12 }}>{paid ? 'ご注文を受け付けました' : 'お支払いを確認しています'}</h1>
      <p style={{ color: '#8A9096', fontSize: 14 }}>{tableLabel(t)}までお持ちします。少々お待ちください。</p>
      {paid && res?.items && (
        <div style={{ background: 'transparent', borderTop: '1px solid #111', borderBottom: '1px solid #E8E8E5', padding: '16px 0', margin: '24px auto', maxWidth: 360, textAlign: 'left', fontSize: 15 }}>
          {res.items.map((i, n) => <div key={n}>{i.name} ×{i.qty}</div>)}
          <div style={{ borderTop: '1px solid #E4E1DB', marginTop: 10, paddingTop: 10, fontWeight: 600 }}>¥{(res.total || 0).toLocaleString('ja-JP')}</div>
        </div>
      )}
      <a href={`/table?t=${encodeURIComponent(t)}`} style={{ display: 'inline-block', marginTop: 24, padding: '12px 28px', background: '#111', color: '#fff', textDecoration: 'none', fontFamily: 'Futura, "Century Gothic", Helvetica, sans-serif', letterSpacing: 3, fontSize: 13 }}>
        ORDER MORE
      </a>
    </main>
  );
}
