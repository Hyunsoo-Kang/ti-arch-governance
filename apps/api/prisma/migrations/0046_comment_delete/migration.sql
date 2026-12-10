-- 063 댓글 삭제: 작성자가 지운 댓글은 행을 남기고 숨긴다
-- AlterTable
ALTER TABLE "artifact_comment" ADD COLUMN "deleted_at" TIMESTAMPTZ;

-- 지운 표시는 되돌리지 않는다. 본문·작성자는 지금처럼 바꿀 수 없다
CREATE OR REPLACE FUNCTION artifact_comment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'artifact_comment is append-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.id <> OLD.id OR NEW.version_id <> OLD.version_id OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.author_id <> OLD.author_id OR NEW.body <> OLD.body OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'only resolution of artifact_comment can change' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    RAISE EXCEPTION 'deleted artifact_comment cannot change' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
