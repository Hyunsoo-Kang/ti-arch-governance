CREATE TABLE "adr_import_upload" (
    "id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "object_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "signed_expires_at" TIMESTAMPTZ NOT NULL,
    "cleanup_after" TIMESTAMPTZ NOT NULL,
    "cleaned_at" TIMESTAMPTZ,
    "preview_result" JSONB,

    CONSTRAINT "adr_import_upload_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "adr_import_upload_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "adr_import_upload_object_key_key" ON "adr_import_upload" ("object_key");
CREATE INDEX "adr_import_upload_cleanup_idx" ON "adr_import_upload" ("cleaned_at", "cleanup_after");

ALTER TABLE "adr_import_batch" ADD COLUMN "upload_id" UUID;
CREATE UNIQUE INDEX "adr_import_batch_upload_id_key" ON "adr_import_batch" ("upload_id");
ALTER TABLE "adr_import_batch" ADD CONSTRAINT "adr_import_batch_upload_id_fkey"
    FOREIGN KEY ("upload_id") REFERENCES "adr_import_upload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
