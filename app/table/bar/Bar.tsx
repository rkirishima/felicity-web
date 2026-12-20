'use client';

import { useEffect, useRef, useState } from 'react';
import { tableLabel } from '@/lib/table-labels';

type Order = { id: string; table: string; name?: string; createdAt: string; total: number; items: { name: string; qty: number }[] };
const KEY = 'felicity_table_done';

let ctx: AudioContext | null = null;
function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}
function beep() {
  try {
    unlockAudio();
    if (!ctx) return;
    const c = ctx;
    [0, 0.25].forEach((t) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.3, c.currentTime + t);
      o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.18);
    });
  } catch {}
}

const SOUND_KEY = 'felicity_table_sound';

export default function Bar() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [showDone, setShowDone] = useState(false);
  const [sound, setSound] = useState(false);
  const [wantSound, setWantSound] = useState(false); // 前回ONにしていた → 最初のタップで自動ON
  const [err, setErr] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    try { setDone(new Set(JSON.parse(localStorage.getItem(KEY) || '[]'))); } catch {}
    try { if (localStorage.getItem(SOUND_KEY) === '1') setWantSound(true); } catch {}
  }, []);

  // リロード後：画面のどこかを1回タップしたら音ONに戻す（ブラウザの自動再生制限のため）
  useEffect(() => {
    if (!wantSound || sound) return;
    const on = () => { unlockAudio(); setSound(true); setWantSound(false); };
    document.addEventListener('pointerdown', on, { once: true });
    return () => document.removeEventListener('pointerdown', on);
  }, [wantSound, sound]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setWantSound(false);
    try { localStorage.setItem(SOUND_KEY, next ? '1' : '0'); } catch {}
    if (next) beep();
  };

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
        <button onClick={(e) => { e.stopPropagation(); toggleSound(); }} onPointerDown={(e) => e.stopPropagation()} style={pill(sound)}>{sound ? '🔔 音ON' : '🔕 タップで音ON'}</button>
        <button onClick={() => setShowDone((v) => !v)} style={pill(showDone)}>{showDone ? '未提供を見る' : `提供済み`}</button>
      </div>
      {wantSound && !sound && (
        <div style={{ marginTop: 12, padding: '14px 16px', borderRadius: 12, background: '#A9C7DD', color: '#2B3035', fontSize: 16, fontWeight: 600, textAlign: 'center' }}>
          画面のどこかをタップすると音がONになります
        </div>
      )}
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
