-- 005: 아키텍처 리뷰(data-model ReviewGate, ReviewChecklistVersion, ReviewApprovalLineVersion, ReviewCycle, Review,
-- ReviewGroundItem, ReviewFinding, ReviewFindingEvent). 게이트는 지우지 않고 사용 중지만 한다(헌장).
-- CreateEnum
CREATE TYPE "ReviewCycleStatus" AS ENUM ('open', 'closed');

-- CreateEnum
CREATE TYPE "ReviewResult" AS ENUM ('pass', 'conditional');

-- CreateEnum
CREATE TYPE "FindingSeverity" AS ENUM ('high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "FindingStatus" AS ENUM ('open', 'resolved', 'closed', 'accepted');

-- CreateEnum
CREATE TYPE "FindingEventKind" AS ENUM ('created', 'updated', 'resolved', 'closed', 'reopened', 'accepted', 'reassigned');

-- CreateTable
CREATE TABLE "review_gate" (
    "id" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "description" VARCHAR(500),
    "sort_order" INTEGER NOT NULL,
    "skippable" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "next_item_no" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "review_gate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_checklist_version" (
    "id" UUID NOT NULL,
    "gate_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "items" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_checklist_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_approval_line_version" (
    "id" UUID NOT NULL,
    "gate_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "stages" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_approval_line_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_cycle" (
    "id" UUID NOT NULL,
    "system_id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "starts_on" DATE,
    "ends_on" DATE,
    "status" "ReviewCycleStatus" NOT NULL DEFAULT 'open',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "review_cycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review" (
    "artifact_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "gate_id" UUID NOT NULL,
    "result" "ReviewResult",
    "result_at" TIMESTAMPTZ,
    "next_finding_no" INTEGER NOT NULL DEFAULT 1,
    "discarded_at" TIMESTAMPTZ,

    CONSTRAINT "review_pkey" PRIMARY KEY ("artifact_id")
);

-- CreateTable
CREATE TABLE "review_ground_item" (
    "version_id" UUID NOT NULL,
    "reference_id" UUID NOT NULL,
    "item_no" INTEGER NOT NULL,

    CONSTRAINT "review_ground_item_pkey" PRIMARY KEY ("version_id","reference_id","item_no")
);

-- CreateTable
CREATE TABLE "review_finding" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "no" INTEGER NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "severity" "FindingSeverity" NOT NULL,
    "grounds" JSONB NOT NULL DEFAULT '[]',
    "checklist_item_nos" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "assignee_id" UUID NOT NULL,
    "due_on" DATE,
    "status" "FindingStatus" NOT NULL DEFAULT 'open',
    "reminded_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "review_finding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_finding_event" (
    "id" UUID NOT NULL,
    "finding_id" UUID NOT NULL,
    "kind" "FindingEventKind" NOT NULL,
    "actor_id" UUID NOT NULL,
    "note" VARCHAR(2000),
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_finding_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "review_checklist_version_gate_version_key" ON "review_checklist_version"("gate_id", "version_no");

-- CreateIndex
CREATE UNIQUE INDEX "review_approval_line_version_gate_version_key" ON "review_approval_line_version"("gate_id", "version_no");

-- CreateIndex
CREATE INDEX "review_cycle_system_idx" ON "review_cycle"("system_id");

-- CreateIndex
CREATE INDEX "review_system_cycle_idx" ON "review"("system_id", "cycle_id");

-- CreateIndex
CREATE INDEX "review_gate_idx" ON "review"("gate_id");

-- CreateIndex
CREATE UNIQUE INDEX "review_cycle_gate_key" ON "review"("cycle_id", "gate_id") WHERE (discarded_at IS NULL);

-- CreateIndex
CREATE INDEX "review_finding_review_status_idx" ON "review_finding"("review_id", "status");

-- CreateIndex
CREATE INDEX "review_finding_assignee_idx" ON "review_finding"("assignee_id", "status");

-- CreateIndex
CREATE INDEX "review_finding_due_idx" ON "review_finding"("status", "due_on");

-- CreateIndex
CREATE UNIQUE INDEX "review_finding_review_no_key" ON "review_finding"("review_id", "no");

-- CreateIndex
CREATE INDEX "review_finding_event_finding_idx" ON "review_finding_event"("finding_id", "at");

-- AddForeignKey
ALTER TABLE "review_checklist_version" ADD CONSTRAINT "review_checklist_version_gate_id_fkey" FOREIGN KEY ("gate_id") REFERENCES "review_gate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_approval_line_version" ADD CONSTRAINT "review_approval_line_version_gate_id_fkey" FOREIGN KEY ("gate_id") REFERENCES "review_gate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_cycle" ADD CONSTRAINT "review_cycle_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "review_cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_gate_id_fkey" FOREIGN KEY ("gate_id") REFERENCES "review_gate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_ground_item" ADD CONSTRAINT "review_ground_item_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_ground_item" ADD CONSTRAINT "review_ground_item_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "artifact_reference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_finding" ADD CONSTRAINT "review_finding_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "review"("artifact_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_finding_event" ADD CONSTRAINT "review_finding_event_finding_id_fkey" FOREIGN KEY ("finding_id") REFERENCES "review_finding"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 회차 이름은 시스템 안에서 대소문자 무시 고유(data-model ReviewCycle.name)
CREATE UNIQUE INDEX "review_cycle_system_name_key" ON "review_cycle" ("system_id", lower("name"));
-- 게이트 이름 대소문자 무시 고유(data-model ReviewGate.name)
CREATE UNIQUE INDEX "review_gate_name_key" ON "review_gate" (lower("name"));

ALTER TABLE "review_cycle" ADD CONSTRAINT "review_cycle_period_check"
  CHECK ("starts_on" IS NULL OR "ends_on" IS NULL OR "ends_on" >= "starts_on");
ALTER TABLE "review_finding" ADD CONSTRAINT "review_finding_no_check" CHECK ("no" >= 1);
ALTER TABLE "review_gate" ADD CONSTRAINT "review_gate_next_item_check" CHECK ("next_item_no" >= 1);
