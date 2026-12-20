// テーブル番号 → 表示名（QRの t= に対応）
export const TABLE_LABELS: Record<string, string> = {
  '1': '1階 4人席A',
  '2': '1階 4人席B',
  '3': '1階 6人席',
  '4': '2階 6人席',
};

export const tableLabel = (t: string) => TABLE_LABELS[t] || `テーブル ${t}`;
