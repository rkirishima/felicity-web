'use client';

import { useEffect, useMemo, useState } from 'react';
import { tableLabel } from '@/lib/table-labels';
import { EVENT_CATEGORIES, EVENT_MENU, EVENT_TITLE, resolveKey, type EventItem } from '@/lib/event-menu';

const C = {
  bg: '#F3EFE7',
  card: '#FFFFFF',
  ink: '#2E3337',
  sub: '#878C90',
  blue: '#A9C7DD',
  blueDeep: '#6F95B0',
  line: '#E6E1D8',
  sand: '#E9E1D2',
};
const serif = '"Cormorant Garamond", "Hiragino Mincho ProN", "Yu Mincho", Georgia, serif';
const sans = '-apple-system, "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif';
const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

// 控えめな幾何学模様（八芒星）
function Pattern() {
  return (
    <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, opacity: 0.18 }} aria-hidden>
      <defs>
        <pattern id="star" width="44" height="44" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#6F95B0" strokeWidth="0.8">
            <rect x="12" y="12" width="20" height="20" />
            <rect x="12" y="12" width="20" height="20" transform="rotate(45 22 22)" />
            <circle cx="22" cy="22" r="3" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#star)" />
    </svg>
  );
}

function Stepper({ q, onAdd, onSub }: { q: number; onAdd: () => void; onSub: () => void }) {
  if (q === 0) {
    return (
      <button onClick={onAdd} aria-label="追加" style={{ ...round, background: C.ink, color: '#fff', border: 0 }}>
        ＋
      </button>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: C.sand, borderRadius: 999, padding: 3 }}>
      <button onClick={onSub} aria-label="減らす" style={{ ...round, width: 34, height: 34, background: '#fff', border: 0 }}>−</button>
      <span style={{ minWidth: 22, textAlign: 'center', fontWeight: 700, fontSize: 16 }}>{q}</span>
      <button onClick={onAdd} aria-label="追加" style={{ ...round, width: 34, height: 34, background: C.ink, color: '#fff', border: 0 }}>＋</button>
    </div>
  );
}

export default function TableMenu({ initialTable }: { initialTable: string }) {
  const [table, setTable] = useState(initialTable);
  const [tableInput, setTableInput] = useState('');
  const [err, setErr] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [sending, setSending] = useState(false);
  const [name, setName] = useState('');
  const [last, setLast] = useState<Record<string, number> | null>(null);
  const [active, setActive] = useState<EventItem['category']>('wine');

  // 端末に記憶：テーブル・名前・前回の注文
  useEffect(() => {
    try {
      if (initialTable) localStorage.setItem('ft_table', initialTable);
      else {
        const t = localStorage.getItem('ft_table');
        if (t) setTable(t);
      }
      setName(localStorage.getItem('ft_name') || '');
      const l = localStorage.getItem('ft_last2');
      if (l) setLast(JSON.parse(l));
    } catch {}
  }, [initialTable]);

  const lines = Object.entries(cart).filter(([k, q]) => q > 0 && resolveKey(k));
  const count = lines.reduce((s, [, q]) => s + q, 0);
  const total = lines.reduce((s, [k, q]) => s + resolveKey(k)!.price * q, 0);
  const add = (k: string, d: number) => setCart((c) => ({ ...c, [k]: Math.max(0, Math.min(20, (c[k] || 0) + d)) }));

  const lastValid = useMemo(
    () => (last ? Object.entries(last).filter(([k, q]) => q > 0 && resolveKey(k)) : []),
    [last]
  );

  async function checkout() {
    setSending(true);
    setErr('');
    try {
      localStorage.setItem('ft_name', name);
      localStorage.setItem('ft_last2', JSON.stringify(Object.fromEntries(lines)));
      localStorage.setItem('ft_table', table);
    } catch {}
    try {
      const r = await fetch('/api/table/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table, name, items: lines.map(([key, qty]) => ({ key, qty })) }),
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
      <main style={{ minHeight: '100vh', background: C.bg, color: C.ink, padding: 28, fontFamily: sans }}>
        <div style={{ fontFamily: serif, fontSize: 30, letterSpacing: 6, marginTop: 48 }}>FELICITY</div>
        <p style={{ marginTop: 28 }}>テーブルのQRコードを読み込んでください。</p>
        <input
          value={tableInput}
          onChange={(e) => setTableInput(e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 4))}
          placeholder="テーブル番号"
          inputMode="numeric"
          style={{ marginTop: 12, fontSize: 20, padding: '10px 14px', width: 180, borderRadius: 12, border: `1px solid ${C.line}` }}
        />
        <button disabled={!tableInput} onClick={() => setTable(tableInput)} style={{ ...cta, marginTop: 14, width: 180, opacity: tableInput ? 1 : 0.4 }}>
          メニューへ
        </button>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', background: C.bg, color: C.ink, fontFamily: sans, paddingBottom: 140 }}>
      {/* Hero */}
      <header style={{ position: 'relative', overflow: 'hidden', background: '#E7EEF3', padding: '28px 22px 22px', borderBottom: `1px solid ${C.line}` }}>
        <Pattern />
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: serif, fontSize: 15, letterSpacing: 5 }}>FELICITY</span>
            <span style={{ fontSize: 12, background: '#fff', padding: '5px 12px', borderRadius: 999, border: `1px solid ${C.line}` }}>
              {tableLabel(table)}
            </span>
          </div>
          <div style={{ fontFamily: serif, fontSize: 38, lineHeight: 1.05, marginTop: 22, fontStyle: 'italic' }}>{EVENT_TITLE}</div>
          <div style={{ fontSize: 13, letterSpacing: 3, color: C.blueDeep, marginTop: 6 }}>DRINK MENU</div>
          <p style={{ fontSize: 12, color: C.sub, margin: '12px 0 0', lineHeight: 1.6 }}>
            お好きなドリンクを選んで、その場でお支払いください。
            <br />
            お席までお持ちします。
          </p>
        </div>
      </header>

      {/* Name + repeat */}
      <section style={{ padding: '16px 16px 4px' }}>
        <label style={{ fontSize: 11, letterSpacing: 2, color: C.sub }}>YOUR NAME（任意・お届けの目印）</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 20))}
          placeholder="例：ゆうこ"
          style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 6, padding: '12px 14px', borderRadius: 12, border: `1px solid ${C.line}`, fontSize: 16, background: '#fff', color: C.ink }}
        />
        {lastValid.length > 0 && count === 0 && (
          <button
            onClick={() => setCart(Object.fromEntries(lastValid))}
            style={{ marginTop: 12, width: '100%', textAlign: 'left', padding: '13px 16px', borderRadius: 14, border: `1px solid ${C.blue}`, background: '#F2F7FA', color: C.ink, fontSize: 14 }}
          >
            <span style={{ fontWeight: 700 }}>↻ もう一杯（前回と同じ）</span>
            <span style={{ display: 'block', fontSize: 12, color: C.sub, marginTop: 3 }}>
              {lastValid.map(([k, q]) => `${resolveKey(k)!.label}×${q}`).join('、')}
            </span>
          </button>
        )}
      </section>

      {/* Category nav */}
      <nav style={{ position: 'sticky', top: 0, zIndex: 5, background: C.bg, padding: '12px 16px', display: 'flex', gap: 8, overflowX: 'auto', borderBottom: `1px solid ${C.line}` }}>
        {EVENT_CATEGORIES.map((c) => (
          <a
            key={c.key}
            href={`#cat-${c.key}`}
            onClick={() => setActive(c.key)}
            style={{
              flex: '0 0 auto', textDecoration: 'none', fontSize: 13, padding: '8px 14px', borderRadius: 999,
              background: active === c.key ? C.ink : '#fff', color: active === c.key ? '#fff' : C.ink, border: `1px solid ${active === c.key ? C.ink : C.line}`,
            }}
          >
            {c.label}
          </a>
        ))}
      </nav>

      {err && <p style={{ margin: 16, padding: 12, background: '#FBE9E7', borderRadius: 10, fontSize: 14 }}>{err}</p>}

      {EVENT_CATEGORIES.map((c) => {
        const items = EVENT_MENU.filter((i) => i.category === c.key);
        if (!items.length) return null;
        return (
          <section key={c.key} id={`cat-${c.key}`} style={{ padding: '22px 16px 0', scrollMarginTop: 64 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
              <h2 style={{ fontFamily: serif, fontSize: 24, fontWeight: 500, margin: 0, fontStyle: 'italic' }}>{c.en}</h2>
              <span style={{ fontSize: 12, color: C.sub }}>{c.label}</span>
            </div>
            <div style={{ background: C.card, borderRadius: 18, border: `1px solid ${C.line}`, overflow: 'hidden' }}>
              {items.map((item, idx) => {
                const opts = item.options || [];
                return (
                  <div key={item.id} style={{ padding: '16px 16px', borderTop: idx ? `1px solid ${C.line}` : 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 600 }}>{item.name}</div>
                        <div style={{ fontFamily: serif, fontSize: 14, color: C.sub, fontStyle: 'italic' }}>{item.en}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap' }}>{yen(item.price)}</div>
                        {!item.options?.length && <Stepper q={cart[item.id] || 0} onAdd={() => add(item.id, 1)} onSub={() => add(item.id, -1)} />}
                      </div>
                    </div>
                    {!!item.options?.length && <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                      {opts.map((o) => {
                        const k = `${item.id}:${o.key}`;
                        const q = cart[k] || 0;
                        return (
                          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            {(
                              <span style={{
                                fontSize: 11, letterSpacing: 2, fontWeight: 700, padding: '4px 10px', borderRadius: 999,
                                background: o.key === 'ice' ? '#E3EEF5' : '#F3E6DA', color: o.key === 'ice' ? C.blueDeep : '#A26B46',
                              }}>
                                {o.label}
                              </span>
                            )}
                            <Stepper q={q} onAdd={() => add(k, 1)} onSub={() => add(k, -1)} />
                          </div>
                        );
                      })}
                    </div>}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <p style={{ textAlign: 'center', fontSize: 11, color: C.sub, marginTop: 28 }}>20歳未満の方・お車の方へのアルコールの提供はいたしません。</p>

      {/* Bottom bar */}
      {count > 0 && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, padding: '12px 16px calc(14px + env(safe-area-inset-bottom))', background: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(8px)', borderTop: `1px solid ${C.line}` }}>
          <div style={{ fontSize: 12, color: C.sub, marginBottom: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {lines.map(([k, q]) => `${resolveKey(k)!.label}×${q}`).join('　')}
          </div>
          <button onClick={checkout} disabled={sending} style={{ ...cta, opacity: sending ? 0.5 : 1 }}>
            {sending ? '決済画面へ移動中…' : (
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ background: C.blue, color: C.ink, borderRadius: 999, minWidth: 26, height: 26, lineHeight: '26px', fontSize: 14 }}>{count}</span>
                <span>注文して支払う</span>
                <span>{yen(total)}</span>
              </span>
            )}
          </button>
        </div>
      )}
    </main>
  );
}

const round: React.CSSProperties = {
  width: 40, height: 40, borderRadius: 999, fontSize: 18, lineHeight: '38px', padding: 0, cursor: 'pointer', color: '#2E3337',
};
const cta: React.CSSProperties = {
  display: 'block', width: '100%', padding: '15px 18px', borderRadius: 999, border: 0, background: '#2E3337', color: '#fff', fontSize: 16, fontWeight: 600,
};
