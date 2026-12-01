import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { WHOLESALE_COOKIE, verifySession } from '@/app/lib/wholesale-auth';
import { beanMinOverridesOf, minOrderKg, minBeanKg, type BeanPrices } from '@/app/lib/wholesale';
import { isFirstOrder } from '@/app/lib/wholesale-server';
import { WholesaleOrder, type WholesaleAccount } from '../WholesaleOrder';

import type { Metadata } from 'next';

// 取引先専用。検索には出さない。
export const metadata: Metadata = {
  title: '業販ご注文 | FELICITY COFFEE ROASTERS',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

// Reads a session cookie and per-account pricing — never cache this page.
export const dynamic = 'force-dynamic';

export default async function WholesalePage() {
  const cookieStore = await cookies();
  const session = await verifySession(cookieStore.get(WHOLESALE_COOKIE)?.value);
  if (!session) redirect('/wholesale/login');

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data } = await supabase
    .from('wholesale_accounts')
    .select(
      'code, company, contact_name, email, phone, postal_code, prefecture, city, street_address, building, special_prices, min_order_kg, extra_beans, only_beans, min_bean_kg, bean_min_kg, free_shipping, delivery_method, must_change_password, active'
    )
    .eq('code', session.code)
    .maybeSingle();

  // Deactivated or deleted between sign-in and now — drop them back to login
  // rather than serving a price sheet they no longer have access to.
  if (!data || !data.active) redirect('/wholesale/login');

  // 初期パスワードのままでは注文させない。取引先自身のパスワードに変えてもらう。
  if (data.must_change_password) redirect('/wholesale/password');

  const account: WholesaleAccount = {
    code: data.code,
    company: data.company,
    contactName: data.contact_name ?? '',
    email: data.email,
    phone: data.phone ?? '',
    postalCode: data.postal_code ?? '',
    prefecture: data.prefecture ?? '',
    city: data.city ?? '',
    streetAddress: data.street_address ?? '',
    building: data.building ?? '',
    // Same shape the order API recomputes from — see `specialPricingOf`.
    specialPricing: (() => {
      const raw = data.special_prices;
      if (!raw || typeof raw !== 'object') return null;
      const special: BeanPrices = {};
      for (const [slug, price] of Object.entries(raw)) {
        if (typeof price === 'number' && Number.isFinite(price) && price > 0) special[slug] = price;
      }
      return Object.keys(special).length > 0 ? special : null;
    })(),
    minOrderKg: minOrderKg(data.min_order_kg),
    extraBeans: Array.isArray(data.extra_beans)
      ? data.extra_beans.filter((slug): slug is string => typeof slug === 'string')
      : [],
    onlyBeans: Array.isArray(data.only_beans)
      ? data.only_beans.filter((slug): slug is string => typeof slug === 'string')
      : [],
    minBeanKg: minBeanKg(data.min_bean_kg),
    beanMinOverrides: beanMinOverridesOf(data.bean_min_kg),
    freeShipping: data.free_shipping,
    deliveryMethod: data.delivery_method === 'hand_delivery' ? 'hand_delivery' : 'shipping',
  };

  return <WholesaleOrder account={{ ...account, firstOrder: await isFirstOrder(supabase, data.code) }} />;
}
