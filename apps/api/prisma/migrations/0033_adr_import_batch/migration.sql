CREATE TYPE "AdrImportStatus" AS ENUM ('ready', 'committed');

CREATE TABLE "adr_import_batch" (
    "id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "status" "AdrImportStatus" NOT NULL DEFAULT 'ready',
    "template_version" INTEGER NOT NULL,
    "adr_count" INTEGER NOT NULL,
    "payload" JSONB,
    "result" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "committed_at" TIMESTAMPTZ,

    CONSTRAINT "adr_import_batch_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "adr_import_batch_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "adr_import_batch_count_check" CHECK ("adr_count" BETWEEN 1 AND 10),
    CONSTRAINT "adr_import_batch_state_check" CHECK (
        ("status" = 'ready' AND "payload" IS NOT NULL AND "result" IS NULL AND "committed_at" IS NULL)
        OR ("status" = 'committed' AND "payload" IS NULL AND "result" IS NOT NULL AND "committed_at" IS NOT NULL)
    )
);

CREATE INDEX "adr_import_batch_expiry_idx" ON "adr_import_batch" ("expires_at");
