CREATE TABLE "artifact_division" (
    "artifact_id" UUID NOT NULL,
    "division_id" UUID NOT NULL,

    CONSTRAINT "artifact_division_pkey" PRIMARY KEY ("artifact_id","division_id")
);

CREATE INDEX "artifact_division_division_idx" ON "artifact_division"("division_id", "artifact_id");

ALTER TABLE "artifact_division" ADD CONSTRAINT "artifact_division_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "artifact_division" ADD CONSTRAINT "artifact_division_division_id_fkey" FOREIGN KEY ("division_id") REFERENCES "division"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "artifact_division" ("artifact_id", "division_id") SELECT "id", "division_id" FROM "artifact";

ALTER TABLE "artifact" DROP CONSTRAINT "artifact_division_id_fkey";
DROP INDEX "artifact_division_type_idx";
ALTER TABLE "artifact" DROP COLUMN "division_id";
CREATE INDEX "artifact_type_idx" ON "artifact"("type");

-- 산출물마다 부문 1개 이상, 전사 공통은 단독(ADR-0019). 한 트랜잭션 안에서 바꿀 수 있게 커밋 시점에 검사한다
CREATE FUNCTION artifact_division_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  target uuid;
  total int;
  common int;
BEGIN
  IF TG_TABLE_NAME = 'artifact' THEN
    target := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    target := OLD.artifact_id;
  ELSE
    target := NEW.artifact_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM artifact WHERE id = target) THEN
    RETURN NULL;
  END IF;
  SELECT count(*), count(*) FILTER (WHERE d.code = 'COMMON')
    INTO total, common
    FROM artifact_division ad JOIN division d ON d.id = ad.division_id
    WHERE ad.artifact_id = target;
  IF total = 0 THEN
    RAISE EXCEPTION 'artifact % has no division', target USING ERRCODE = 'check_violation';
  END IF;
  IF common > 0 AND total > 1 THEN
    RAISE EXCEPTION 'artifact % mixes COMMON with other divisions', target USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER artifact_division_check_rows
  AFTER INSERT OR DELETE OR UPDATE ON "artifact_division"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION artifact_division_check();

CREATE CONSTRAINT TRIGGER artifact_division_check_artifact
  AFTER INSERT ON "artifact"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION artifact_division_check();
