CREATE TABLE "artifact_comment" (
    "id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "parent_id" UUID,
    "author_id" UUID NOT NULL,
    "body" VARCHAR(4000) NOT NULL,
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artifact_comment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "artifact_comment_body_check" CHECK (length(btrim("body")) >= 1)
);

CREATE INDEX "artifact_comment_version_idx" ON "artifact_comment"("version_id", "created_at");

ALTER TABLE "artifact_comment" ADD CONSTRAINT "artifact_comment_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "artifact_comment" ADD CONSTRAINT "artifact_comment_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "artifact_comment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 댓글은 고치거나 지울 수 없다. 해결 표시만 바꿀 수 있다(FR-011a)
CREATE FUNCTION artifact_comment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'artifact_comment is append-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.id <> OLD.id OR NEW.version_id <> OLD.version_id OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.author_id <> OLD.author_id OR NEW.body <> OLD.body OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'only resolution of artifact_comment can change' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER artifact_comment_guard BEFORE UPDATE OR DELETE ON "artifact_comment"
  FOR EACH ROW EXECUTE FUNCTION artifact_comment_guard();
