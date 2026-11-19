-- 조직(담당·팀) 기준 데이터. 가입 시 소속을 고르는 데 쓰며 권한과는 무관하다
CREATE TABLE "org_unit" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    CONSTRAINT "org_unit_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "team" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "org_unit_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL,
    CONSTRAINT "team_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "org_unit_code_key" ON "org_unit"("code");
CREATE UNIQUE INDEX "team_code_key" ON "team"("code");
ALTER TABLE "team" ADD CONSTRAINT "team_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "org_unit" ("code", "name", "sort_order") VALUES ('DAA', '항공담당', 0);
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'OAS', '항공관리시스템팀', id, 0 FROM "org_unit" WHERE code = 'DAA';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'OAP', '항공영업시스템팀', id, 1 FROM "org_unit" WHERE code = 'DAA';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'IOT', 'DC클라우드팀', id, 2 FROM "org_unit" WHERE code = 'DAA';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'DIN', '정보보안팀', id, 3 FROM "org_unit" WHERE code = 'DAA';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'SAB', '항공사업팀', id, 4 FROM "org_unit" WHERE code = 'DAA';
INSERT INTO "org_unit" ("code", "name", "sort_order") VALUES ('DMT', '공항/물류담당', 1);
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'SCN', '공항/물류사업팀', id, 0 FROM "org_unit" WHERE code = 'DMT';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'SMT', '모빌리티사업팀', id, 1 FROM "org_unit" WHERE code = 'DMT';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'DBD', '플랫폼사업팀', id, 2 FROM "org_unit" WHERE code = 'DMT';
INSERT INTO "org_unit" ("code", "name", "sort_order") VALUES ('DFM', '금융담당', 2);
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'SFS', '금융DX1팀', id, 0 FROM "org_unit" WHERE code = 'DFM';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'SFB', '금융DX2팀', id, 1 FROM "org_unit" WHERE code = 'DFM';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'SIC', 'AX사업팀', id, 2 FROM "org_unit" WHERE code = 'DFM';
INSERT INTO "org_unit" ("code", "name", "sort_order") VALUES ('DIT', 'DX컨설팅담당', 3);
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'DCS', '공항/물류컨설팅팀', id, 0 FROM "org_unit" WHERE code = 'DIT';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'DCL', '모빌리티컨설팅팀', id, 1 FROM "org_unit" WHERE code = 'DIT';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'DFC', '금융컨설팅팀', id, 2 FROM "org_unit" WHERE code = 'DIT';
INSERT INTO "team" ("code", "name", "org_unit_id", "sort_order") SELECT 'DTI', 'TI팀', id, 3 FROM "org_unit" WHERE code = 'DIT';

ALTER TABLE "app_user" ADD COLUMN "team_id" UUID;
-- 이 마이그레이션 전에 가입한 개발 데이터는 TI팀으로 옮긴다
UPDATE "app_user" SET "team_id" = (SELECT id FROM "team" WHERE code = 'DTI') WHERE "team_id" IS NULL;
ALTER TABLE "app_user" ALTER COLUMN "team_id" SET NOT NULL;
ALTER TABLE "app_user" ALTER COLUMN "job_title" DROP NOT NULL;
ALTER TABLE "app_user" DROP CONSTRAINT "app_user_signup_division_id_fkey";
ALTER TABLE "app_user" DROP COLUMN "signup_division_id", DROP COLUMN "department";
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
