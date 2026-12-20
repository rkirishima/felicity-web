'use client';

import { useEffect, useMemo, useState } from 'react';
import { tableLabel } from '@/lib/table-labels';
import { EVENT_CATEGORIES, EVENT_MENU, EVENT_TITLE, resolveKey, type EventItem } from '@/lib/event-menu';

const C = { bg: '#FAFAF8', ink: '#111111', sub: '#8E8E8E', line: '#E8E8E5', accent: '#A9C7DD' };
const futura = 'Futura, "Futura PT", "Century Gothic", "Helvetica Neue", Helvetica, Arial, sans-serif';
const helv = '"Helvetica Neue", Helvetica, Arial, "Hiragino Sans", "Noto Sans JP", sans-serif';
const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

function Stepper({ q, onAdd, onSub }: { q: number; onAdd: () => void; onSub: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      {q > 0 && (
        <>
          <button onClick={onSub} aria-label="減らす" style={{ ...circle, background: 'transparent', color: C.ink, border: `1px solid ${C.ink}` }}>−</button>
          <span style={{ minWidth: 14, textAlign: 'center', fontFamily: futura, fontSize: 16 }}>{q}</span>
        </>
      )}
      <button onClick={onAdd} aria-label="追加" style={{ ...circle, background: C.ink, color: '#fff', border: `1px solid ${C.ink}` }}>+</button>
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
  const [email, setEmail] = useState('');
  const [last, setLast] = useState<Record<string, number> | null>(null);
  const [remaining, setRemaining] = useState<Record<string, number>>({});
  const [active, setActive] = useState<EventItem['category']>('alcohol');

  useEffect(() => {
    try {
      if (initialTable) localStorage.setItem('ft_table', initialTable);
      else {
        const t = localStorage.getItem('ft_table');
        if (t) setTable(t);
      }
      setName(localStorage.getItem('ft_name') || '');
      setEmail(localStorage.getItem('ft_email') || '');
      const l = localStorage.getItem('ft_last2');
      if (l) setLast(JSON.parse(l));
    } catch {}
  }, [initialTable]);

  useEffect(() => {
    const load = () => fetch('/api/table/stock', { cache: 'no-store' }).then((r) => r.json()).then((d) => setRemaining(d.remaining || {})).catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  const lines = Object.entries(cart).filter(([k, q]) => q > 0 && resolveKey(k));
  const count = lines.reduce((s, [, q]) => s + q, 0);
  const total = lines.reduce((s, [k, q]) => s + resolveKey(k)!.price * q, 0);
  const add = (k: string, d: number) =>
    setCart((c) => {
      const left = remaining[k.split(':')[0]];
      const max = left === undefined ? 20 : left;
      return { ...c, [k]: Math.max(0, Math.min(max, (c[k] || 0) + d)) };
    });
  const lastValid = useMemo(() => (last ? Object.entries(last).filter(([k, q]) => q > 0 && resolveKey(k)) : []), [last]);

  async function checkout() {
    setSending(true);
    setErr('');
    try {
      localStorage.setItem('ft_name', name);
      localStorage.setItem('ft_email', email);
      localStorage.setItem('ft_last2', JSON.stringify(Object.fromEntries(lines)));
      localStorage.setItem('ft_table', table);
    } catch {}
    try {
      const r = await fetch('/api/table/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table, name, email, items: lines.map(([key, qty]) => ({ key, qty })) }),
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
      <main style={{ minHeight: '100vh', background: C.bg, color: C.ink, padding: '64px 24px', fontFamily: helv }}>
        <div style={{ fontFamily: futura, fontSize: 22, letterSpacing: 8 }}>FELICITY</div>
        <p style={{ marginTop: 32, fontSize: 14 }}>テーブルのQRコードを読み込んでください。</p>
        <input
          value={tableInput}
          onChange={(e) => setTableInput(e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 4))}
          placeholder="Table No."
          inputMode="numeric"
          style={{ ...field, marginTop: 16, width: 180 }}
        />
        <button disabled={!tableInput} onClick={() => setTable(tableInput)} style={{ ...cta, marginTop: 16, width: 180, opacity: tableInput ? 1 : 0.3 }}>
          MENU
        </button>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', background: C.bg, color: C.ink, fontFamily: helv, paddingBottom: 140 }}>
      <header style={{ padding: '36px 24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: futura, fontSize: 13, letterSpacing: 6 }}>FELICITY</span>
          <span style={{ fontSize: 11, letterSpacing: 1, color: C.sub }}>{tableLabel(table)}</span>
        </div>
        <h1 style={{ fontFamily: futura, fontWeight: 500, fontSize: 34, letterSpacing: -0.5, margin: '40px 0 0' }}>{EVENT_TITLE}</h1>
        <p style={{ fontSize: 12, color: C.sub, margin: '10px 0 0', lineHeight: 1.7 }}>
          選んで、その場でお支払い。お席までお持ちします。
        </p>
      </header>

      <section style={{ padding: '0 24px' }}>
        <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder="お名前（任意）" style={field} />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value.trim().slice(0, 100))}
          placeholder="レシート用メール（任意）"
          type="email"
          inputMode="email"
          autoComplete="email"
          style={{ ...field, marginTop: 4 }}
        />
        <p style={{ fontSize: 10, color: C.sub, margin: '6px 0 0' }}>入力するとレシートがメールで届きます。次回からは自動で入ります。</p>
        {lastValid.length > 0 && count === 0 && (
          <button
            onClick={() => setCart(Object.fromEntries(lastValid))}
            style={{ marginTop: 12, width: '100%', textAlign: 'left', padding: '14px 0', background: 'transparent', border: 0, borderBottom: `1px solid ${C.ink}`, color: C.ink, fontSize: 13 }}
          >
            <span style={{ fontFamily: futura, letterSpacing: 2 }}>ONE MORE →</span>
            <span style={{ marginLeft: 10, color: C.sub }}>{lastValid.map(([k, q]) => `${resolveKey(k)!.label}×${q}`).join('、')}</span>
          </button>
        )}
      </section>

      <nav style={{ position: 'sticky', top: 0, zIndex: 5, background: C.bg, padding: '18px 24px 0', display: 'flex', gap: 22, overflowX: 'auto', borderBottom: `1px solid ${C.line}`, marginTop: 20 }}>
        {EVENT_CATEGORIES.map((c) => (
          <a
            key={c.key}
            href={`#cat-${c.key}`}
            onClick={() => setActive(c.key)}
            style={{
              flex: '0 0 auto', textDecoration: 'none', fontFamily: futura, fontSize: 12, letterSpacing: 2, paddingBottom: 12,
              color: active === c.key ? C.ink : C.sub, borderBottom: `1.5px solid ${active === c.key ? C.ink : 'transparent'}`,
            }}
          >
            {c.en.toUpperCase()}
          </a>
        ))}
      </nav>

      {err && <p style={{ margin: '16px 24px', fontSize: 13, color: '#C0392B' }}>{err}</p>}

      {EVENT_CATEGORIES.map((c) => {
        const items = EVENT_MENU.filter((i) => i.category === c.key && !(remaining[i.id] === 0 && !cart[i.id]));
        if (!items.length) return null;
        return (
          <section key={c.key} id={`cat-${c.key}`} style={{ padding: '36px 24px 0', scrollMarginTop: 50 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 style={{ fontFamily: futura, fontSize: 11, letterSpacing: 3, fontWeight: 500, margin: 0 }}>{c.en.toUpperCase()}</h2>
              <span style={{ fontSize: 11, color: C.sub }}>{c.label}</span>
            </div>
            <div style={{ marginTop: 8 }}>
              {items.map((item) => (
                <div key={item.id} style={{ padding: '18px 0', borderBottom: `1px solid ${C.line}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 16 }}>{item.name}</div>
                      <div style={{ fontSize: 12, color: C.sub, marginTop: 3 }}>
                        {item.en}　{yen(item.price)}
                        {remaining[item.id] > 0 && <span style={{ marginLeft: 8, color: '#C0392B' }}>残り{remaining[item.id]}杯</span>}
                      </div>
                      {item.note && <div style={{ fontSize: 11, color: C.sub, marginTop: 2 }}>{item.note}</div>}
                    </div>
                    {!item.options?.length && (remaining[item.id] === 0 && !cart[item.id]
                      ? <span style={{ fontFamily: futura, fontSize: 11, letterSpacing: 2, color: C.sub }}>SOLD OUT</span>
                      : <Stepper q={cart[item.id] || 0} onAdd={() => add(item.id, 1)} onSub={() => add(item.id, -1)} />)}
                  </div>
                  {!!item.options?.length && (
                    <div style={{ marginTop: 12 }}>
                      {item.options.map((o) => {
                        const k = `${item.id}:${o.key}`;
                        return (
                          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0 6px 2px' }}>
                            <span style={{ fontFamily: futura, fontSize: 11, letterSpacing: 3, color: o.key === 'ice' ? '#5F8BAA' : C.ink }}>{o.label}</span>
                            <Stepper q={cart[k] || 0} onAdd={() => add(k, 1)} onSub={() => add(k, -1)} />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <p style={{ padding: '32px 24px 0', fontSize: 10, color: C.sub, lineHeight: 1.6 }}>20歳未満の方・お車の方へのアルコールの提供はいたしません。</p>

      {count > 0 && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, padding: '14px 24px calc(16px + env(safe-area-inset-bottom))', background: 'rgba(250,250,248,0.96)', backdropFilter: 'blur(8px)', borderTop: `1px solid ${C.line}` }}>
          <div style={{ fontSize: 11, color: C.sub, marginBottom: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {lines.map(([k, q]) => `${resolveKey(k)!.label}×${q}`).join('　')}
          </div>
          <button onClick={checkout} disabled={sending} style={{ ...cta, opacity: sending ? 0.4 : 1 }}>
            {sending ? '…' : (
              <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>ORDER · {count}</span>
                <span>{yen(total)}</span>
              </span>
            )}
          </button>
        </div>
      )}
    </main>
  );
}

const circle: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 999, fontSize: 17, lineHeight: '30px', padding: 0, cursor: 'pointer', fontFamily: 'Helvetica, Arial, sans-serif',
};
const field: React.CSSProperties = {
  display: 'block', width: '100%', boxSizing: 'border-box', padding: '12px 0', border: 0, borderBottom: '1px solid #111', background: 'transparent',
  fontSize: 16, color: '#111', borderRadius: 0, outline: 'none',
};
const cta: React.CSSProperties = {
  display: 'block', width: '100%', padding: '16px 20px', borderRadius: 0, border: 0, background: '#111', color: '#fff',
  fontFamily: 'Futura, "Futura PT", "Century Gothic", "Helvetica Neue", Helvetica, Arial, sans-serif', fontSize: 14, letterSpacing: 3,
};
