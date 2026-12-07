-- 043 기술 동향: 기술별 출처 연결(endoflife.date·OSV), 최신 릴리스·지원 종료, 최소 허용 버전의 취약점, 웹훅 알림 기록

-- AlterTable
ALTER TABLE "technology" ADD COLUMN     "eol_product" VARCHAR(80),
ADD COLUMN     "intel_pinned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "osv_package" VARCHAR(200);

-- CreateTable
CREATE TABLE "technology_intel" (
    "technology_id" UUID NOT NULL,
    "latest_version" VARCHAR(40),
    "latest_released_on" DATE,
    "cycles" JSONB NOT NULL DEFAULT '[]',
    "checked_at" TIMESTAMPTZ NOT NULL,
    "error" VARCHAR(300),

    CONSTRAINT "technology_intel_pkey" PRIMARY KEY ("technology_id")
);

-- CreateTable
CREATE TABLE "technology_vulnerability" (
    "technology_id" UUID NOT NULL,
    "version" VARCHAR(40) NOT NULL,
    "osv_id" VARCHAR(60) NOT NULL,
    "cve" VARCHAR(40),
    "severity" VARCHAR(20),
    "summary" VARCHAR(300) NOT NULL,
    "published_at" TIMESTAMPTZ,
    "first_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technology_vulnerability_pkey" PRIMARY KEY ("technology_id","version","osv_id")
);

-- CreateTable
CREATE TABLE "technology_intel_notice" (
    "technology_id" UUID NOT NULL,
    "kind" VARCHAR(10) NOT NULL,
    "key" VARCHAR(120) NOT NULL,
    "notified_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technology_intel_notice_pkey" PRIMARY KEY ("technology_id","kind","key")
);

-- AddForeignKey
ALTER TABLE "technology_intel" ADD CONSTRAINT "technology_intel_technology_id_fkey" FOREIGN KEY ("technology_id") REFERENCES "technology"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technology_vulnerability" ADD CONSTRAINT "technology_vulnerability_technology_id_fkey" FOREIGN KEY ("technology_id") REFERENCES "technology"("id") ON DELETE CASCADE ON UPDATE CASCADE;
