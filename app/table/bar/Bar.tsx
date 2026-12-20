'use client';

import { useEffect, useRef, useState } from 'react';
import { tableLabel } from '@/lib/table-labels';

type Order = { id: string; table: string; name?: string; createdAt: string; total: number; items: { name: string; qty: number }[] };
const KEY = 'felicity_table_done';

function beep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [0, 0.25].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.3, ctx.currentTime + t);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.18);
    });
  } catch {}
}

export default function Bar() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [showDone, setShowDone] = useState(false);
  const [sound, setSound] = useState(false);
  const [err, setErr] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    try { setDone(new Set(JSON.parse(localStorage.getItem(KEY) || '[]'))); } catch {}
  }, []);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const d = await (await fetch('/api/table/orders', { cache: 'no-store' })).json();
        if (stop || !d.orders) throw 0;
        const list: Order[] = d.orders;
        if (seen.current) {
          if (list.some((o) => !seen.current!.has(o.id)) && sound) beep();
        }
        seen.current = new Set(list.map((o) => o.id));
        setOrders(list);
        setErr(false);
      } catch { if (!stop) setErr(true); }
    };
    load();
    const id = setInterval(load, 6000);
    return () => { stop = true; clearInterval(id); };
  }, [sound]);

  const toggle = (id: string) => {
    setDone((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      try { localStorage.setItem(KEY, JSON.stringify([...n].slice(-300))); } catch {}
      return n;
    });
  };

  const open = orders.filter((o) => !done.has(o.id)).reverse(); // 古い順
  const list = showDone ? orders.filter((o) => done.has(o.id)) : open;
  const ago = (s: string) => Math.max(0, Math.round((Date.now() - new Date(s).getTime()) / 60000));

  return (
    <main style={{ minHeight: '100vh', background: '#2B3035', color: '#fff', fontFamily: 'system-ui, sans-serif', padding: 16 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: 20, margin: 0, flex: 1 }}>テーブル注文 {err && <span style={{ color: '#F7A' }}>（接続エラー）</span>}</h1>
        <button onClick={() => { setSound(true); beep(); }} style={pill(sound)}>{sound ? '🔔 音ON' : '🔕 タップで音ON'}</button>
        <button onClick={() => setShowDone((v) => !v)} style={pill(showDone)}>{showDone ? '未提供を見る' : `提供済み`}</button>
      </div>
      {list.length === 0 && <p style={{ opacity: 0.6, marginTop: 40, textAlign: 'center' }}>{showDone ? '提供済みはまだありません' : '未提供の注文はありません'}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12, marginTop: 16 }}>
        {list.map((o) => (
          <div key={o.id} style={{ background: showDone ? '#444' : '#F6F3EE', color: showDone ? '#ccc' : '#2B3035', borderRadius: 14, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 22, fontWeight: 700 }}>{tableLabel(o.table)}{o.name && <span style={{ fontSize: 18, fontWeight: 600, marginLeft: 8 }}>{o.name}さん</span>}</span>
              <span style={{ fontSize: 13, opacity: 0.7 }}>{ago(o.createdAt)}分前</span>
            </div>
            <div style={{ marginTop: 8, fontSize: 17, lineHeight: 1.6 }}>
              {o.items.map((i, n) => <div key={n}>{i.name} <b>×{i.qty}</b></div>)}
            </div>
            <button onClick={() => toggle(o.id)} style={{ marginTop: 12, width: '100%', padding: 12, borderRadius: 10, border: 0, fontSize: 16, background: showDone ? '#666' : '#A9C7DD', color: '#2B3035', fontWeight: 600 }}>
              {showDone ? '未提供に戻す' : '提供済み'}
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}

function pill(on: boolean): React.CSSProperties {
  return { padding: '8px 14px', borderRadius: 999, border: 0, background: on ? '#A9C7DD' : '#555', color: on ? '#2B3035' : '#fff', fontSize: 14 };
}
