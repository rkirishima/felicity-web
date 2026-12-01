-- 管理者用の下見リンク（/wholesale/preview?code=...&t=...）の鍵
--
-- 取引先ごとのランダム値。service role からしか読めない（RLS 有効・ポリシーなし）。
-- NULL の取引先は下見できない。鍵を変えたいときは値を作り直せば旧リンクは無効になる。
ALTER TABLE wholesale_accounts ADD COLUMN IF NOT EXISTS preview_token text;
COMMENT ON COLUMN wholesale_accounts.preview_token IS
  '管理者の下見リンクの鍵。NULLなら下見不可。作り直すと旧リンクは無効。';
UPDATE wholesale_accounts
SET preview_token = encode(extensions.gen_random_bytes(24), 'hex')
WHERE preview_token IS NULL;
