// イベント用ドリンクメニュー（テーブルQRオーダー）。
// square: Squareカタログのバリエーション（価格はSquare側が正）。
// square が無いものはカスタム商品として price で計上。
// 価格の変更はここ（カスタム商品）かSquare（カタログ商品）で。

export type EventOption = { key: string; label: string; square?: string; price?: number };
export type EventItem = {
  id: string;
  name: string;
  en: string;
  category: 'alcohol' | 'nonalc' | 'coffee';
  note?: string; // 産地・品種など（任意）
  price: number; // 表示価格（税込）
  square?: string;
  options?: EventOption[]; // HOT / ICE など
};

export const EVENT_TITLE = 'Drink Menu';

export const EVENT_CATEGORIES: { key: EventItem['category']; label: string; en: string }[] = [
  { key: 'alcohol', label: 'アルコール', en: 'Alcohol' },
  { key: 'nonalc', label: 'ノンアルコール', en: 'Non-Alcoholic' },
  { key: 'coffee', label: 'コーヒー・紅茶', en: 'Coffee & Tea' },
];

export const EVENT_MENU: EventItem[] = [
  { id: 'wine-white', name: '白ワイン', en: 'White Wine', category: 'alcohol', price: 900 },
  { id: 'wine-red', name: '赤ワイン', en: 'Red Wine', category: 'alcohol', price: 900 },
  { id: 'beer', name: 'ビール', en: 'Beer', category: 'alcohol', price: 700 },
  {
    id: 'coffee', name: 'コーヒー', en: 'Coffee', category: 'coffee', price: 600,
    options: [
      { key: 'hot', label: 'HOT', square: '3DPQKGYKOEELN57EKN25MSE6' }, // アメリカーノ
      { key: 'ice', label: 'ICE', square: 'W6WGVQRTJ3WNIYFUXORV3HWE' }, // 水出しアイスコーヒー
    ],
  },
  {
    id: 'latte', name: 'カフェラテ', en: 'Caffè Latte', category: 'coffee', price: 700,
    square: 'DVOQJOGVPJRF7LEVISMHGNZ4',
    options: [{ key: 'hot', label: 'HOT' }, { key: 'ice', label: 'ICE' }],
  },
  {
    id: 'tea', name: '紅茶', en: 'Black Tea', category: 'coffee', price: 700,
    square: '7XKL223NYWAVJZPKKUVCSLKE', // TEA Lord Bergamot
    options: [{ key: 'hot', label: 'HOT' }],
  },
  { id: 'sparkling-na', name: 'ノンアルコールスパークリングワイン', en: 'Non-Alcoholic Sparkling Wine', category: 'nonalc', price: 600 },
  { id: 'beer-na', name: 'ノンアルコールビール', en: 'Non-Alcoholic Beer', category: 'nonalc', price: 600 },
  { id: 'orange', name: 'フレッシュオレンジジュース', en: 'Fresh Orange Juice', category: 'nonalc', price: 750 },
  { id: 'ginger', name: '自家製ジンジャーエール', en: 'Homemade Ginger Ale', category: 'nonalc', price: 750, square: 'P7XTNZEVUE2TBJYWT326CMDH' },
  { id: 'apple', name: 'アップルジュース', en: 'Apple Juice', category: 'nonalc', price: 250, square: 'VYW5T66EE27SMSQIQS2Q7LPA' },
];

// カートのキー: "<itemId>" または "<itemId>:<optionKey>"
export function resolveKey(key: string) {
  const [id, opt] = key.split(':');
  const item = EVENT_MENU.find((i) => i.id === id);
  if (!item) return null;
  const option = item.options?.find((o) => o.key === opt);
  if (item.options?.length && !option) return null;
  return {
    item,
    option,
    label: option && item.options!.length > 1 ? `${item.name}（${option.label}）` : item.name,
    price: option?.price ?? item.price,
    square: option?.square ?? item.square,
  };
}

// 残り杯数の制限（テーブル注文で since 以降に売れた数で判定）
export const STOCK_LIMITS: Record<string, { limit: number; since: string }> = {
  'sparkling-na': { limit: 0, since: '2026-12-20T09:30:00Z' },
  beer: { limit: 3, since: '2026-12-20T10:33:00Z' },
  'beer-na': { limit: 2, since: '2026-12-20T10:33:00Z' },
  'wine-white': { limit: 6, since: '2026-12-20T10:34:00Z' },
};
