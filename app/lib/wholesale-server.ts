// Server-side helpers shared by the wholesale order and confirm routes.
//
// Both routes need the same three things: the signed-in account, a price
// recomputed from that account (never from the browser), and the fulfilment
// side-effects once an order becomes real.

import { cookies } from 'next/headers';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { WHOLESALE_COOKIE, verifySession } from '@/app/lib/wholesale-auth';
import { beanMinOverridesOf, extraChargesOf, minBeanKg, type BeanPrices, type DeliveryMethod, type QuoteTerms } from '@/app/lib/wholesale';

export type AccountRecord = {
  code: string;
  company: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  /** 銘柄別のお取り決め単価。{ slug: 税抜/kg }。空なら価格表どおり。 */
  special_prices: BeanPrices | null;
  /** 1回のご注文の最低数量(kg)。 */
  min_order_kg: number | null;
  /** 価格表外で、この取引先にだけ出している銘柄の slug。 */
  extra_beans: string[] | null;
  /** 空でなければ、この取引先にはこの銘柄だけを出す（価格表は出さない）。 */
  only_beans: string[] | null;
  /** 1銘柄あたりの最低数量(kg)。既定0.1。 */
  min_bean_kg: number | string | null;
  /** 銘柄ごとの最低数量の上書き { slug: kg }。 */
  bean_min_kg: Record<string, unknown> | null;
  /** 未請求の豆以外の請求（初回の器具代など）。次のご注文に必ず乗る。 */
  pending_extras: unknown;
  free_shipping: boolean;
  delivery_method: DeliveryMethod;
  active: boolean;
};

export function serviceClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// Resolves the signed-in trade account. `proxy.ts` already rejects requests
// without a session; this re-check exists so a route is never authorised by
// proxy alone, and so the account row is re-read (a deactivated customer stops
// ordering immediately rather than at cookie expiry).
export async function currentAccount(
  supabase: SupabaseClient
): Promise<AccountRecord | null> {
  const cookieStore = await cookies();
  const session = await verifySession(cookieStore.get(WHOLESALE_COOKIE)?.value);
  if (!session) return null;

  const { data } = await supabase
    .from('wholesale_accounts')
    .select(
      'code, company, contact_name, email, phone, special_prices, min_order_kg, extra_beans, only_beans, min_bean_kg, bean_min_kg, pending_extras, free_shipping, delivery_method, active'
    )
    .eq('code', session.code)
    .maybeSingle();

  if (!data || !data.active) return null;
  return data as AccountRecord;
}

// jsonb comes back as whatever was stored, so anything that isn't a positive
// number is dropped rather than trusted into the arithmetic.
export function specialPricingOf(account: AccountRecord): BeanPrices | null {
  const raw = account.special_prices;
  if (!raw || typeof raw !== 'object') return null;

  const special: BeanPrices = {};
  for (const [slug, price] of Object.entries(raw)) {
    if (typeof price === 'number' && Number.isFinite(price) && price > 0) special[slug] = price;
  }
  return Object.keys(special).length > 0 ? special : null;
}

// text[] は取り違えると全銘柄を素通しさせかねないので、文字列だけを通す。
export function extraBeansOf(account: AccountRecord): string[] {
  return Array.isArray(account.extra_beans)
    ? account.extra_beans.filter((slug): slug is string => typeof slug === 'string')
    : [];
}

export function onlyBeansOf(account: AccountRecord): string[] {
  return Array.isArray(account.only_beans)
    ? account.only_beans.filter((slug): slug is string => typeof slug === 'string')
    : [];
}

// 注文が成立した（振込の注文を受けた／カード決済が済んだ）ら、その注文に乗せた
// 器具代などを取引先の未請求から消す。注文に乗せた分だけを消すので、あとから
// 足された請求は次の注文に残る。
export async function settleBilledExtras(
  supabase: SupabaseClient,
  accountCode: string,
  billed: unknown,
): Promise<void> {
  const billedList = extraChargesOf(billed);
  if (billedList.length === 0) return;
  const { data } = await supabase
    .from('wholesale_accounts')
    .select('pending_extras')
    .eq('code', accountCode)
    .maybeSingle();
  const remaining = [...extraChargesOf(data?.pending_extras)];
  for (const b of billedList) {
    const i = remaining.findIndex((r) => r.name === b.name && r.qty === b.qty && r.unitPrice === b.unitPrice);
    if (i >= 0) remaining.splice(i, 1);
  }
  const { error } = await supabase
    .from('wholesale_accounts')
    .update({ pending_extras: remaining })
    .eq('code', accountCode);
  if (error) console.error('[wholesale] settle extras failed:', error);
}

// はじめてのご注文かどうか。お試しとして最低ロットをかけないために使う。
// カード決済を途中でやめた注文（pending_payment）は成立していないので数えない。
export async function isFirstOrder(supabase: SupabaseClient, code: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('wholesale_orders')
    .select('id', { count: 'exact', head: true })
    .eq('account_code', code)
    .neq('status', 'pending_payment');
  // 読めなかったときは、お試し扱いにせず通常の最低ロットに倒す。
  if (error) {
    console.error('[wholesale] order count failed:', error);
    return false;
  }
  return (count ?? 0) === 0;
}

export function termsOf(account: AccountRecord): QuoteTerms {
  return {
    freeShipping: account.free_shipping,
    deliveryMethod: account.delivery_method,
    minBeanKg: minBeanKg(account.min_bean_kg),
    beanMinOverrides: beanMinOverridesOf(account.bean_min_kg),
    extras: extraChargesOf(account.pending_extras),
  };
}

// Mirrors the retail flow: orders are echoed into Square as a record, with the
// money left at zero so wholesale revenue isn't double-counted against Stripe.
// Supabase remains the source of truth for invoicing.
export async function createSquareWholesaleOrder(params: {
  orderId: string;
  company: string;
  contactName?: string | null;
  email?: string;
  phone?: string | null;
  shippingAddress: string;
  lines: { name: string; kg: number }[];
  paymentMethod: string;
  note?: string;
}): Promise<string | null> {
  const squareToken = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID;
  if (!squareToken || !locationId) {
    console.warn('[wholesale] Square not configured — skipping order echo');
    return null;
  }

  const methodLabel = params.paymentMethod === 'bank_transfer' ? '銀行振込' : 'カード決済';

  const payload = {
    idempotency_key: params.orderId,
    order: {
      location_id: locationId,
      reference_id: params.orderId,
      customer_note: [
        `業販注文（${methodLabel}）`,
        `取引先: ${params.company}`,
        params.contactName ? `担当: ${params.contactName}` : null,
        params.email ? `メール: ${params.email}` : null,
        params.phone ? `電話: ${params.phone}` : null,
        `配送先: ${params.shippingAddress}`,
        params.note ? `備考: ${params.note}` : null,
      ]
        .filter(Boolean)
        .join('\n'),
      // 100g単位の注文があるので、数量はkg・小数1桁で持たせる。単位を付けないと
      // Square は小数の数量を受け付けない。
      line_items: params.lines.map((l) => ({
        name: `【業販】${l.name}`,
        quantity: String(l.kg),
        quantity_unit: { measurement_unit: { weight_unit: 'METRIC_KILOGRAM' }, precision: 1 },
        base_price_money: { amount: 0, currency: 'JPY' },
        note: `${l.kg}kg（業販・${methodLabel}）`,
      })),
    },
  };

  try {
    const res = await fetch('https://connect.squareup.com/v2/orders', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${squareToken}`,
        'Content-Type': 'application/json',
        'Square-Version': '2024-01-18',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      console.error('[wholesale] Square order failed:', await res.text());
      return null;
    }
    const result = await res.json();
    return result.order?.id ?? null;
  } catch (err) {
    // Square is a bookkeeping echo, not the order itself — never fail the order.
    console.error('[wholesale] Square order error:', err);
    return null;
  }
}
