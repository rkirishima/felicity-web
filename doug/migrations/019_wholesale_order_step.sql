-- 取引先ごとの数量の刻み
--
-- 既定は100g（0.1kg）単位。自由丁 葉山店（WW7YUQ）は500g単位で受ける。
ALTER TABLE wholesale_accounts
  ADD COLUMN IF NOT EXISTS order_step_kg numeric(2,1) NOT NULL DEFAULT 0.1;
ALTER TABLE wholesale_accounts
  ADD CONSTRAINT wholesale_accounts_order_step_kg_check CHECK (order_step_kg >= 0.1 AND order_step_kg <= 1);
COMMENT ON COLUMN wholesale_accounts.order_step_kg IS
  '数量の刻み(kg)。既定0.1（100g単位）。自由丁 葉山店は0.5（500g単位）。';
UPDATE wholesale_accounts SET order_step_kg = 0.5 WHERE code = 'WW7YUQ';
