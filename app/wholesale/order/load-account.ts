// 注文画面に渡す取引先データの読み込み。ログインした取引先の注文画面と、
// 管理者の下見（/wholesale/preview）で同じ形を使う。
import type { SupabaseClient } from '@supabase/supabase-js';
import { beanMinOverridesOf, extraChargesOf, minOrderKg, minBeanKg, type BeanPrices } from '@/app/lib/wholesale';
import type { WholesaleAccount } from '../WholesaleOrder';

export type LoadedAccount = {
  account: WholesaleAccount;
  active: boolean;
  mustChangePassword: boolean;
};

const stringList = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.filter((slug): slug is string => typeof slug === 'string') : [];

export async function loadWholesaleAccount(
  supabase: SupabaseClient,
  code: string,
): Promise<LoadedAccount | null> {
  const { data } = await supabase
    .from('wholesale_accounts')
    .select(
      'code, company, contact_name, email, phone, postal_code, prefecture, city, street_address, building, special_prices, min_order_kg, extra_beans, only_beans, min_bean_kg, bean_min_kg, pending_extras, free_shipping, delivery_method, must_change_password, active'
    )
    .eq('code', code)
    .maybeSingle();
  if (!data) return null;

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
    extraBeans: stringList(data.extra_beans),
    onlyBeans: stringList(data.only_beans),
    minBeanKg: minBeanKg(data.min_bean_kg),
    beanMinOverrides: beanMinOverridesOf(data.bean_min_kg),
    pendingExtras: extraChargesOf(data.pending_extras),
    freeShipping: data.free_shipping,
    deliveryMethod: data.delivery_method === 'hand_delivery' ? 'hand_delivery' : 'shipping',
  };

  return { account, active: data.active, mustChangePassword: Boolean(data.must_change_password) };
}
