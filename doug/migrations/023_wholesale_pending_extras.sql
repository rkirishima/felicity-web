-- 豆以外の請求（器具代など）を次のご注文に必ず乗せる
--
-- 自由丁 葉山店は初回にコーヒー器具も納品したため、その代金（税抜17,713円・
-- 10%対象）を初回のお支払いに含める。注文が成立したら pending_extras から消える。
ALTER TABLE wholesale_accounts
  ADD COLUMN IF NOT EXISTS pending_extras jsonb NOT NULL DEFAULT '[]'::jsonb;
COMMENT ON COLUMN wholesale_accounts.pending_extras IS
  '未請求の豆以外の請求（器具代など・10%対象）。[{name, qty, unitPrice(税抜)}]。次のご注文に必ず乗り、注文成立で消える。';

ALTER TABLE wholesale_orders
  ADD COLUMN IF NOT EXISTS extras jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS extras_subtotal int NOT NULL DEFAULT 0;
COMMENT ON COLUMN wholesale_orders.extras IS '豆以外の明細（器具代など・10%対象）。[{name, qty, unitPrice, amount}]';
COMMENT ON COLUMN wholesale_orders.tax_shipping IS '10%対象（送料＋器具代など）の消費税。';

UPDATE wholesale_accounts SET pending_extras = '[
  {"name": "CLEVER ドリッパー L", "qty": 2, "unitPrice": 2520},
  {"name": "ORIGAMI アロマガラスコーヒーサーバー", "qty": 2, "unitPrice": 1400},
  {"name": "Kalita FP103 ホワイト・100枚入り", "qty": 1, "unitPrice": 353},
  {"name": "EPEIOS ドリップケトル", "qty": 1, "unitPrice": 9520}
]'::jsonb
WHERE code = 'WW7YUQ';
