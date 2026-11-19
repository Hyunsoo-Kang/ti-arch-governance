-- 인증 코드 채널(이메일·문자)과 휴대폰 번호(암호문). ADR-0013
CREATE TYPE "CodeChannel" AS ENUM ('email', 'sms');

ALTER TABLE "verification_code" ADD COLUMN "channel" "CodeChannel" NOT NULL DEFAULT 'sms';
UPDATE "verification_code" SET "channel" = 'email';
DROP INDEX "verification_code_challenge_idx";
CREATE INDEX "verification_code_challenge_idx" ON "verification_code"("email", "purpose", "channel", "challenge_hash");

ALTER TABLE "captured_mail" ADD COLUMN "channel" "CodeChannel" NOT NULL DEFAULT 'email';

-- 이 마이그레이션 전에 가입한 개발 데이터는 번호가 없으므로 빈 암호문과 0000으로 채운다. 이 사용자들은 문자 로그인을 할 수 없다
ALTER TABLE "app_user" ADD COLUMN "phone_cipher" BYTEA;
ALTER TABLE "app_user" ADD COLUMN "phone_last4" VARCHAR(4);
UPDATE "app_user" SET "phone_cipher" = '\x'::bytea, "phone_last4" = '0000' WHERE "phone_cipher" IS NULL;
ALTER TABLE "app_user" ALTER COLUMN "phone_cipher" SET NOT NULL;
ALTER TABLE "app_user" ALTER COLUMN "phone_last4" SET NOT NULL;
