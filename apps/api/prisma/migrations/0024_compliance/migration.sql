-- 006: 아키텍처 컴플라이언스 평가(data-model ComplianceTemplate, ComplianceTemplateVersion, ComplianceApprovalLineVersion,
-- ComplianceCampaign, ComplianceCampaignTarget, ComplianceAssessment, ComplianceVersion, ComplianceGroundItem,
-- ComplianceCitation, ComplianceJudgment, ComplianceJudgmentGround, ComplianceException, ComplianceAction,
-- ComplianceActionEvent). 평가표는 지우지 않고 사용 중지만 한다(헌장).
-- CreateEnum
CREATE TYPE "ComplianceCampaignStatus" AS ENUM ('draft', 'open', 'closed');

-- CreateEnum
CREATE TYPE "ComplianceGrade" AS ENUM ('compliant', 'partial', 'noncompliant');

-- CreateEnum
CREATE TYPE "ComplianceCitationPart" AS ENUM ('self', 'judgment', 'exception');

-- CreateEnum
CREATE TYPE "ComplianceCitationTarget" AS ENUM ('version', 'checklist', 'finding');

-- CreateEnum
CREATE TYPE "ComplianceJudgmentValue" AS ENUM ('compliant', 'noncompliant', 'exception', 'na');

-- CreateEnum
CREATE TYPE "ComplianceExceptionKind" AS ENUM ('adr', 'own');

-- CreateEnum
CREATE TYPE "ComplianceActionStatus" AS ENUM ('open', 'resolved', 'closed');

-- CreateEnum
CREATE TYPE "ComplianceActionEventKind" AS ENUM ('created', 'updated', 'resolved', 'closed', 'reopened', 'reassigned');

-- CreateTable
CREATE TABLE "compliance_template" (
    "id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "description" VARCHAR(500),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "next_item_no" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "compliance_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_template_version" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "items" JSONB NOT NULL,
    "pass_threshold" INTEGER NOT NULL DEFAULT 900,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_template_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_approval_line_version" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "stages" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_approval_line_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_campaign" (
    "id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "due_on" DATE NOT NULL,
    "template_id" UUID NOT NULL,
    "template_version_id" UUID,
    "line_version_id" UUID,
    "division_codes" TEXT[],
    "status" "ComplianceCampaignStatus" NOT NULL DEFAULT 'draft',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "started_at" TIMESTAMPTZ,
    "closed_at" TIMESTAMPTZ,

    CONSTRAINT "compliance_campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_campaign_target" (
    "campaign_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,
    "assessor_id" UUID NOT NULL,
    "self_checker_id" UUID,

    CONSTRAINT "compliance_campaign_target_pkey" PRIMARY KEY ("campaign_id","system_id")
);

-- CreateTable
CREATE TABLE "compliance_assessment" (
    "artifact_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,
    "campaign_id" UUID,
    "template_id" UUID NOT NULL,
    "assessor_id" UUID NOT NULL,
    "self_checker_id" UUID,
    "next_action_no" INTEGER NOT NULL DEFAULT 1,
    "due_reminded_at" TIMESTAMPTZ,
    "discarded_at" TIMESTAMPTZ,

    CONSTRAINT "compliance_assessment_pkey" PRIMARY KEY ("artifact_id")
);

-- CreateTable
CREATE TABLE "compliance_version" (
    "version_id" UUID NOT NULL,
    "template_version_id" UUID NOT NULL,
    "line_version_id" UUID NOT NULL,
    "self_submitted_at" TIMESTAMPTZ,
    "self_submitted_by" UUID,
    "self_by_architect" BOOLEAN NOT NULL DEFAULT false,
    "rate" INTEGER,
    "grade" "ComplianceGrade",
    "counts" JSONB,
    "approved_at" TIMESTAMPTZ,

    CONSTRAINT "compliance_version_pkey" PRIMARY KEY ("version_id")
);

-- CreateTable
CREATE TABLE "compliance_ground_item" (
    "version_id" UUID NOT NULL,
    "reference_id" UUID NOT NULL,
    "item_no" INTEGER NOT NULL,

    CONSTRAINT "compliance_ground_item_pkey" PRIMARY KEY ("version_id","reference_id","item_no")
);

-- CreateTable
CREATE TABLE "compliance_citation" (
    "id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "reference_id" UUID NOT NULL,
    "item_key" VARCHAR(8) NOT NULL,
    "part" "ComplianceCitationPart" NOT NULL,
    "target" "ComplianceCitationTarget" NOT NULL,
    "target_no" INTEGER,

    CONSTRAINT "compliance_citation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_judgment" (
    "version_id" UUID NOT NULL,
    "item_key" VARCHAR(8) NOT NULL,
    "value" "ComplianceJudgmentValue" NOT NULL,
    "required" BOOLEAN NOT NULL,

    CONSTRAINT "compliance_judgment_pkey" PRIMARY KEY ("version_id","item_key")
);

-- CreateTable
CREATE TABLE "compliance_judgment_ground" (
    "version_id" UUID NOT NULL,
    "item_key" VARCHAR(8) NOT NULL,
    "ground_artifact_id" UUID NOT NULL,
    "ground_version_no" INTEGER NOT NULL,
    "ground_item_no" INTEGER NOT NULL,

    CONSTRAINT "compliance_judgment_ground_pkey" PRIMARY KEY ("version_id","item_key","ground_artifact_id","ground_version_no","ground_item_no")
);

-- CreateTable
CREATE TABLE "compliance_exception" (
    "id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "item_key" VARCHAR(8) NOT NULL,
    "ground_key" VARCHAR(80) NOT NULL,
    "kind" "ComplianceExceptionKind" NOT NULL,
    "adr_artifact_id" UUID,
    "adr_version_no" INTEGER,
    "reason" TEXT,
    "expires_on" DATE,
    "expiring_notified_at" TIMESTAMPTZ,
    "expired_at" TIMESTAMPTZ,

    CONSTRAINT "compliance_exception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_action" (
    "id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "no" INTEGER NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "item_keys" TEXT[],
    "assignee_id" UUID NOT NULL,
    "due_on" DATE NOT NULL,
    "status" "ComplianceActionStatus" NOT NULL DEFAULT 'open',
    "reminded_at" TIMESTAMPTZ,
    "overdue_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "compliance_action_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_action_event" (
    "id" UUID NOT NULL,
    "action_id" UUID NOT NULL,
    "kind" "ComplianceActionEventKind" NOT NULL,
    "actor_id" UUID NOT NULL,
    "note" VARCHAR(2000),
    "links" JSONB NOT NULL DEFAULT '[]',
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_action_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "compliance_template_version_template_version_key" ON "compliance_template_version"("template_id", "version_no");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_approval_line_version_template_version_key" ON "compliance_approval_line_version"("template_id", "version_no");

-- CreateIndex
CREATE INDEX "compliance_campaign_status_idx" ON "compliance_campaign"("status");

-- CreateIndex
CREATE INDEX "compliance_assessment_system_idx" ON "compliance_assessment"("system_id");

-- CreateIndex
CREATE INDEX "compliance_assessment_campaign_idx" ON "compliance_assessment"("campaign_id");

-- CreateIndex
CREATE INDEX "compliance_assessment_assessor_idx" ON "compliance_assessment"("assessor_id");

-- CreateIndex
CREATE INDEX "compliance_assessment_self_checker_idx" ON "compliance_assessment"("self_checker_id");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_assessment_campaign_system_key" ON "compliance_assessment"("campaign_id", "system_id") WHERE (campaign_id IS NOT NULL AND discarded_at IS NULL);

-- CreateIndex
CREATE INDEX "compliance_citation_version_idx" ON "compliance_citation"("version_id");

-- CreateIndex
CREATE INDEX "compliance_judgment_value_idx" ON "compliance_judgment"("value");

-- CreateIndex
CREATE INDEX "compliance_judgment_ground_artifact_idx" ON "compliance_judgment_ground"("ground_artifact_id", "ground_item_no");

-- CreateIndex
CREATE INDEX "compliance_exception_assessment_idx" ON "compliance_exception"("assessment_id");

-- CreateIndex
CREATE INDEX "compliance_exception_expires_idx" ON "compliance_exception"("expires_on");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_exception_version_item_key" ON "compliance_exception"("version_id", "item_key");

-- CreateIndex
CREATE INDEX "compliance_action_assessment_status_idx" ON "compliance_action"("assessment_id", "status");

-- CreateIndex
CREATE INDEX "compliance_action_assignee_idx" ON "compliance_action"("assignee_id", "status");

-- CreateIndex
CREATE INDEX "compliance_action_due_idx" ON "compliance_action"("status", "due_on");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_action_assessment_no_key" ON "compliance_action"("assessment_id", "no");

-- CreateIndex
CREATE INDEX "compliance_action_event_action_idx" ON "compliance_action_event"("action_id", "at");

-- AddForeignKey
ALTER TABLE "compliance_template_version" ADD CONSTRAINT "compliance_template_version_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "compliance_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_approval_line_version" ADD CONSTRAINT "compliance_approval_line_version_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "compliance_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_campaign" ADD CONSTRAINT "compliance_campaign_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "compliance_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_campaign" ADD CONSTRAINT "compliance_campaign_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "compliance_template_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_campaign" ADD CONSTRAINT "compliance_campaign_line_version_id_fkey" FOREIGN KEY ("line_version_id") REFERENCES "compliance_approval_line_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_campaign_target" ADD CONSTRAINT "compliance_campaign_target_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "compliance_campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_campaign_target" ADD CONSTRAINT "compliance_campaign_target_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assessment" ADD CONSTRAINT "compliance_assessment_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assessment" ADD CONSTRAINT "compliance_assessment_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assessment" ADD CONSTRAINT "compliance_assessment_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "compliance_campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_assessment" ADD CONSTRAINT "compliance_assessment_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "compliance_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_version" ADD CONSTRAINT "compliance_version_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_version" ADD CONSTRAINT "compliance_version_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "compliance_template_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_version" ADD CONSTRAINT "compliance_version_line_version_id_fkey" FOREIGN KEY ("line_version_id") REFERENCES "compliance_approval_line_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_ground_item" ADD CONSTRAINT "compliance_ground_item_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "compliance_version"("version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_ground_item" ADD CONSTRAINT "compliance_ground_item_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "artifact_reference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_citation" ADD CONSTRAINT "compliance_citation_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "compliance_version"("version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_citation" ADD CONSTRAINT "compliance_citation_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "artifact_reference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_judgment" ADD CONSTRAINT "compliance_judgment_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "compliance_version"("version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_judgment_ground" ADD CONSTRAINT "compliance_judgment_ground_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "compliance_version"("version_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_exception" ADD CONSTRAINT "compliance_exception_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "compliance_assessment"("artifact_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_action" ADD CONSTRAINT "compliance_action_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "compliance_assessment"("artifact_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_action_event" ADD CONSTRAINT "compliance_action_event_action_id_fkey" FOREIGN KEY ("action_id") REFERENCES "compliance_action"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 평가표·회차 이름은 대소문자 무시 고유(data-model ComplianceTemplate.name, ComplianceCampaign.name)
CREATE UNIQUE INDEX "compliance_template_name_key" ON "compliance_template" (lower("name"));
CREATE UNIQUE INDEX "compliance_campaign_name_key" ON "compliance_campaign" (lower("name"));
-- 증빙 세부 인용 고유 키(target_no NULL 포함, data-model ComplianceCitation)
CREATE UNIQUE INDEX "compliance_citation_key" ON "compliance_citation"
  ("version_id", "reference_id", "item_key", "part", "target", COALESCE("target_no", 0));
ALTER TABLE "compliance_template" ADD CONSTRAINT "compliance_template_next_item_check" CHECK ("next_item_no" >= 1);
ALTER TABLE "compliance_template_version" ADD CONSTRAINT "compliance_template_version_threshold_check"
  CHECK ("pass_threshold" BETWEEN 500 AND 1000);
ALTER TABLE "compliance_campaign" ADD CONSTRAINT "compliance_campaign_divisions_check"
  CHECK (cardinality("division_codes") >= 1);
ALTER TABLE "compliance_assessment" ADD CONSTRAINT "compliance_assessment_next_action_check" CHECK ("next_action_no" >= 1);
ALTER TABLE "compliance_version" ADD CONSTRAINT "compliance_version_rate_check"
  CHECK ("rate" IS NULL OR "rate" BETWEEN 0 AND 1000);
ALTER TABLE "compliance_action" ADD CONSTRAINT "compliance_action_no_check" CHECK ("no" >= 1);
ALTER TABLE "compliance_action" ADD CONSTRAINT "compliance_action_item_keys_check" CHECK (cardinality("item_keys") >= 1);
