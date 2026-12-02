-- CreateEnum
CREATE TYPE "AiSurfaceFallback" AS ENUM ('disabled', 'empty', 'invalid', 'timeout', 'provider_error');

-- AlterTable
ALTER TABLE "ai_settings" ADD COLUMN     "layout_enabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "ai_advice_surface" (
    "request_id" UUID NOT NULL,
    "catalog_id" VARCHAR(120) NOT NULL,
    "catalog_version" VARCHAR(20) NOT NULL,
    "components" JSONB NOT NULL DEFAULT '[]',
    "fallback" BOOLEAN NOT NULL DEFAULT false,
    "fallback_reason" "AiSurfaceFallback",
    "component_count" INTEGER NOT NULL DEFAULT 0,
    "dropped" JSONB NOT NULL DEFAULT '{}',
    "layout_ms" INTEGER NOT NULL DEFAULT 0,
    "provider" "AiProvider",
    "model" VARCHAR(80),
    "prompt_version" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_advice_surface_pkey" PRIMARY KEY ("request_id")
);

-- AddForeignKey
ALTER TABLE "ai_advice_surface" ADD CONSTRAINT "ai_advice_surface_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ai_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 009 제약(data-model)
ALTER TABLE "ai_advice_surface" ADD CONSTRAINT "ai_advice_surface_count" CHECK ("component_count" BETWEEN 0 AND 200);
ALTER TABLE "ai_advice_surface" ADD CONSTRAINT "ai_advice_surface_fallback" CHECK ("fallback" = ("fallback_reason" IS NOT NULL));
