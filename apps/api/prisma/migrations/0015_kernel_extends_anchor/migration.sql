-- 기준선 기반 관계(부문 기준선 → 전사 공통 기준선)와 댓글 대상 위치(B6·B9)
ALTER TYPE "ReferenceRelation" ADD VALUE IF NOT EXISTS 'extends';

ALTER TABLE "artifact_comment" ADD COLUMN "anchor" VARCHAR(40);
