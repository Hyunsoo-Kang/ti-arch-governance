ALTER TABLE "artifact" ADD COLUMN "search_text" TEXT NOT NULL DEFAULT '',
ADD COLUMN "approved_text" TEXT;

UPDATE "artifact" a SET
  "search_text" = (SELECT v.title || ' ' || v.summary FROM "artifact_version" v
                   WHERE v.artifact_id = a.id AND v.version_no = a.latest_version_no),
  "approved_text" = (SELECT v.title || ' ' || v.summary FROM "artifact_version" v
                     WHERE v.artifact_id = a.id AND v.version_no = a.approved_version_no);

CREATE INDEX "artifact_search_text_trgm" ON "artifact" USING GIN ("search_text" gin_trgm_ops);
CREATE INDEX "artifact_approved_text_trgm" ON "artifact" USING GIN ("approved_text" gin_trgm_ops);
