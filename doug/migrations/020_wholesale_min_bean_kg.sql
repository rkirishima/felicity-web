-- 1銘柄あたりの最低数量
--
-- 019 の order_step_kg（刻みそのものを500gにする）は意図違いだったため置き換え。
-- 自由丁 葉山店は「1銘柄500gから、その上は100g単位」。
ALTER TABLE wholesale_accounts
  ADD COLUMN IF NOT EXISTS min_bean_kg numeric(2,1) NOT NULL DEFAULT 0.1;
ALTER TABLE wholesale_accounts
  ADD CONSTRAINT wholesale_accounts_min_bean_kg_check CHECK (min_bean_kg >= 0.1 AND min_bean_kg <= 5);
COMMENT ON COLUMN wholesale_accounts.min_bean_kg IS
  '1銘柄あたりの最低数量(kg)。その上は100g単位。既定0.1。自由丁 葉山店は0.5（500g〜）。';
UPDATE wholesale_accounts SET min_bean_kg = 0.5, order_step_kg = 0.1 WHERE code = 'WW7YUQ';
COMMENT ON COLUMN wholesale_accounts.order_step_kg IS
  '非推奨（019で追加、020で min_bean_kg に置き換え）。アプリからは読まない。';
