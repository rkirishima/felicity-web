// イベント用ドリンクメニュー（テーブルQRオーダー）。
// square: Squareカタログのバリエーション（価格はSquare側が正）。
// square が無いものはカスタム商品として price で計上。
// 価格の変更はここ（カスタム商品）かSquare（カタログ商品）で。

export type EventOption = { key: string; label: string; square?: string; price?: number };
export type EventItem = {
  id: string;
  name: string;
  en: string;
  category: 'wine' | 'beer' | 'coffee' | 'soft';
  price: number; // 表示価格（税込）
  square?: string;
  options?: EventOption[]; // HOT / ICE など
};

export const EVENT_TITLE = 'Drink Menu';

export const EVENT_CATEGORIES: { key: EventItem['category']; label: string; en: string }[] = [
  { key: 'wine', label: 'ワイン', en: 'Wine' },
  { key: 'beer', label: 'ビール', en: 'Beer' },
  { key: 'coffee', label: 'コーヒー・紅茶', en: 'Coffee & Tea' },
  { key: 'soft', label: 'ソフトドリンク', en: 'Soft Drinks' },
];

export const EVENT_MENU: EventItem[] = [
  { id: 'sparkling', name: 'スパークリングワイン', en: 'Sparkling Wine', category: 'wine', price: 900 },
  { id: 'sparkling-na', name: 'ノンアルコールスパークリング', en: 'Non-Alcoholic Sparkling', category: 'wine', price: 600 },
  { id: 'wine-white', name: '白ワイン', en: 'White Wine', category: 'wine', price: 900 },
  { id: 'wine-red', name: '赤ワイン', en: 'Red Wine', category: 'wine', price: 900 },
  { id: 'beer', name: 'ビール', en: 'Beer', category: 'beer', price: 700 },
  { id: 'beer-na', name: 'ノンアルコールビール', en: 'Non-Alcoholic Beer', category: 'beer', price: 600 },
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
  { id: 'orange', name: 'フレッシュオレンジジュース', en: 'Fresh Orange Juice', category: 'soft', price: 750 },
  { id: 'ginger', name: '自家製ジンジャーエール', en: 'Homemade Ginger Ale', category: 'soft', price: 750, square: 'P7XTNZEVUE2TBJYWT326CMDH' },
  { id: 'apple', name: 'アップルジュース', en: 'Apple Juice', category: 'soft', price: 250, square: 'VYW5T66EE27SMSQIQS2Q7LPA' },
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
