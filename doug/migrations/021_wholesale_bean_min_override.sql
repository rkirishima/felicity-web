-- 銘柄ごとの最低数量の上書き
--
-- min_bean_kg は取引先の既定。銘柄によって変えたいときはここで上書きする。
-- 自由丁 葉山店: ブレンドは500gから、コロンビア デカフェは300gから（どちらも100g単位）。
ALTER TABLE wholesale_accounts
  ADD COLUMN IF NOT EXISTS bean_min_kg jsonb NOT NULL DEFAULT '{}'::jsonb;
COMMENT ON COLUMN wholesale_accounts.bean_min_kg IS
  '銘柄ごとの最低数量(kg)の上書き。{"<bean slug>": kg}。なければ min_bean_kg。';
UPDATE wholesale_accounts SET bean_min_kg = '{"colombia-decaf": 0.3}'::jsonb WHERE code = 'WW7YUQ';
