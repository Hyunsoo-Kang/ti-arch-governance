-- CreateEnum
CREATE TYPE "CodePurpose" AS ENUM ('signup', 'login');

-- CreateTable
CREATE TABLE "verification_code" (
    "id" UUID NOT NULL,
    "email" CITEXT NOT NULL,
    "purpose" "CodePurpose" NOT NULL,
    "code_hmac" BYTEA NOT NULL,
    "challenge_hash" BYTEA NOT NULL,
    "issued_by" UUID,
    "signup_payload" JSONB,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "consumed_at" TIMESTAMPTZ,
    "invalidated_at" TIMESTAMPTZ,
    "request_ip" INET,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "captured_mail" (
    "id" UUID NOT NULL,
    "to" CITEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "captured_mail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "verification_code_email_idx" ON "verification_code"("email", "created_at" DESC);

-- CreateIndex
CREATE INDEX "verification_code_ip_idx" ON "verification_code"("request_ip", "created_at" DESC);

-- CreateIndex
CREATE INDEX "verification_code_challenge_idx" ON "verification_code"("email", "purpose", "challenge_hash");

-- CreateIndex
CREATE INDEX "captured_mail_to_idx" ON "captured_mail"("to", "created_at" DESC);
