-- 取引先専用ラインナップ
--
-- extra_beans は価格表に「足す」列。only_beans は価格表を「置き換える」列で、
-- 空でなければその取引先にはこの銘柄だけを（この順で）表示・注文させる。
-- 自由丁 葉山店（株式会社FREEMONT / WW7YUQ）はシングルオリジンではなく
-- ブレンド3種＋コロンビア デカフェの納品。

ALTER TABLE wholesale_accounts
  ADD COLUMN IF NOT EXISTS only_beans text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN wholesale_accounts.only_beans IS
  '空でなければ、この取引先にはこの銘柄だけを表示・注文させる（価格表は出さない）。app/lib/wholesale.ts の slug。';

UPDATE wholesale_accounts
SET only_beans = ARRAY['blend-tanada', 'blend-umi', 'blend-sora', 'colombia-decaf']
WHERE code = 'WW7YUQ';
