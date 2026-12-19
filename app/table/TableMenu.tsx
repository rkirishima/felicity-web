'use client';

import { useEffect, useMemo, useState } from 'react';
import { tableLabel } from '@/lib/table-labels';

type Variation = { id: string; name: string; price: number };
type Item = { id: string; name: string; description: string; variations: Variation[] };

const C = { bg: '#F6F3EE', card: '#FFFFFF', blue: '#A9C7DD', ink: '#3B4248', gray: '#8A9096', line: '#E4E1DB' };
const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;
const vLabel = (v: Variation) => (v.name === '通常' || v.name === 'Regular' ? '' : v.name);

export default function TableMenu({ initialTable }: { initialTable: string }) {
  const [table, setTable] = useState(initialTable);
  const [tableInput, setTableInput] = useState('');
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [sending, setSending] = useState(false);
  const [name, setName] = useState('');
  const [last, setLast] = useState<Record<string, number> | null>(null);

  // 端末に記憶：テーブル・名前・前回の注文（QRを読み直さなくても続けて頼める）
  useEffect(() => {
    try {
      if (initialTable) localStorage.setItem('ft_table', initialTable);
      else {
        const t = localStorage.getItem('ft_table');
        if (t) setTable(t);
      }
      setName(localStorage.getItem('ft_name') || '');
      const l = localStorage.getItem('ft_last');
      if (l) setLast(JSON.parse(l));
    } catch {}
  }, [initialTable]);

  useEffect(() => {
    fetch('/api/table/menu')
      .then((r) => r.json())
      .then((d) => (d.items ? setItems(d.items) : setErr('メニューを読み込めませんでした')))
      .catch(() => setErr('メニューを読み込めませんでした'));
  }, []);

  const vmap = useMemo(() => {
    const m = new Map<string, { item: Item; v: Variation }>();
    items?.forEach((item) => item.variations.forEach((v) => m.set(v.id, { item, v })));
    return m;
  }, [items]);

  const lines = Object.entries(cart).filter(([, q]) => q > 0);
  const count = lines.reduce((s, [, q]) => s + q, 0);
  const total = lines.reduce((s, [id, q]) => s + (vmap.get(id)?.v.price || 0) * q, 0);
  const add = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(20, (c[id] || 0) + d)) }));

  async function checkout() {
    setSending(true);
    setErr('');
    try {
      localStorage.setItem('ft_name', name);
      localStorage.setItem('ft_last', JSON.stringify(Object.fromEntries(lines)));
      localStorage.setItem('ft_table', table);
    } catch {}
    try {
      const r = await fetch('/api/table/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table, name, items: lines.map(([variationId, qty]) => ({ variationId, qty })) }),
      });
      const d = await r.json();
      if (d.url) {
        window.location.href = d.url;
        return;
      }
      setErr(d.error || 'エラーが発生しました');
    } catch {
      setErr('通信エラーです。もう一度お試しください');
    }
    setSending(false);
  }

  if (!table) {
    return (
      <main style={{ minHeight: '100vh', background: C.bg, color: C.ink, padding: 24, fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ fontSize: 22, letterSpacing: 2, marginTop: 40 }}>FELICITY</h1>
        <p style={{ marginTop: 24 }}>テーブル番号を入力してください</p>
        <input
          inputMode="numeric"
          value={tableInput}
          onChange={(e) => setTableInput(e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 4))}
          style={{ marginTop: 12, fontSize: 28, padding: '10px 14px', width: 140, borderRadius: 12, border: `1px solid ${C.line}` }}
        />
        <button
          disabled={!tableInput}
          onClick={() => setTable(tableInput)}
          style={{ display: 'block', marginTop: 16, padding: '12px 28px', borderRadius: 999, border: 0, background: C.ink, color: '#fff', fontSize: 16, opacity: tableInput ? 1 : 0.4 }}
        >
          メニューへ
        </button>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', background: C.bg, color: C.ink, fontFamily: 'system-ui, sans-serif', paddingBottom: 120 }}>
      <header style={{ position: 'sticky', top: 0, background: C.bg, padding: '18px 20px 12px', borderBottom: `1px solid ${C.line}`, zIndex: 5 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 18, letterSpacing: 3, fontWeight: 600 }}>FELICITY</span>
          <span style={{ fontSize: 14, background: C.blue, padding: '4px 12px', borderRadius: 999 }}>{tableLabel(table)}</span>
        </div>
        <p style={{ fontSize: 12, color: C.gray, margin: '6px 0 0' }}>ドリンクを選んで、そのままお支払いください。お席までお持ちします。</p>
      </header>

      <div style={{ padding: '12px 16px 0' }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 20))}
          placeholder="お名前（任意・お届けの目印に）"
          style={{ width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: 12, border: `1px solid ${C.line}`, fontSize: 16, background: '#fff' }}
        />
        {last && items && count === 0 && Object.keys(last).some((id) => vmap.has(id)) && (
          <button
            onClick={() => setCart(Object.fromEntries(Object.entries(last).filter(([id]) => vmap.has(id))))}
            style={{ marginTop: 10, width: '100%', padding: 13, borderRadius: 999, border: `1px solid ${C.ink}`, background: '#fff', color: C.ink, fontSize: 15, fontWeight: 600 }}
          >
            ↻ 前回と同じものをもう一度（
            {Object.entries(last).filter(([id]) => vmap.has(id)).map(([id, q]) => `${vmap.get(id)!.item.name}×${q}`).join('、')}）
          </button>
        )}
      </div>

      {err && <p style={{ margin: 16, padding: 12, background: '#FBE9E7', borderRadius: 10, fontSize: 14 }}>{err}</p>}
      {!items && !err && <p style={{ padding: 20, color: C.gray }}>読み込み中…</p>}

      <div style={{ padding: '8px 16px' }}>
        {items?.map((item) => (
          <div key={item.id} style={{ background: C.card, borderRadius: 14, padding: '14px 16px', marginTop: 10, border: `1px solid ${C.line}` }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{item.name}</div>
            {item.variations.map((v) => {
              const q = cart[v.id] || 0;
              return (
                <div key={v.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                  <span style={{ fontSize: 14, color: C.gray }}>
                    {vLabel(v) && <span style={{ color: C.ink, marginRight: 8 }}>{vLabel(v)}</span>}
                    {yen(v.price)}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {q > 0 && (
                      <>
                        <button onClick={() => add(v.id, -1)} style={btn(false)}>−</button>
                        <span style={{ minWidth: 18, textAlign: 'center', fontWeight: 600 }}>{q}</span>
                      </>
                    )}
                    <button onClick={() => add(v.id, 1)} style={btn(true)}>＋</button>
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {count > 0 && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '12px 16px calc(12px + env(safe-area-inset-bottom))', background: '#fff', borderTop: `1px solid ${C.line}` }}>
          <div style={{ fontSize: 13, color: C.gray, marginBottom: 8 }}>
            {lines.map(([id, q]) => {
              const e = vmap.get(id);
              return e ? `${e.item.name}${vLabel(e.v) ? `（${vLabel(e.v)}）` : ''}×${q}` : '';
            }).join('、')}
          </div>
          <button
            onClick={checkout}
            disabled={sending}
            style={{ width: '100%', padding: '15px', borderRadius: 999, border: 0, background: C.ink, color: '#fff', fontSize: 17, fontWeight: 600, opacity: sending ? 0.5 : 1 }}
          >
            {sending ? '決済画面へ移動中…' : `${count}点 ${yen(total)} を支払う`}
          </button>
        </div>
      )}
    </main>
  );
}

function btn(primary: boolean): React.CSSProperties {
  return {
    width: 36, height: 36, borderRadius: 999, fontSize: 18, lineHeight: '34px', padding: 0,
    border: primary ? 0 : '1px solid #D5D2CC', background: primary ? '#A9C7DD' : '#fff', color: '#3B4248',
  };
}
