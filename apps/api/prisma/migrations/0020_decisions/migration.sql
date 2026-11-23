-- 004: ADR 영역 행·근거 항목·조회용 행(data-model Adr, AdrGroundItem, AdrTechnology, AdrSystem)
-- CreateTable
CREATE TABLE "adr" (
    "artifact_id" UUID NOT NULL,
    "architect_area" "ArchitectArea" NOT NULL,
    "next_option_no" INTEGER NOT NULL DEFAULT 1,
    "superseded_by_artifact_id" UUID,

    CONSTRAINT "adr_pkey" PRIMARY KEY ("artifact_id")
);

-- CreateTable
CREATE TABLE "adr_ground_item" (
    "version_id" UUID NOT NULL,
    "reference_id" UUID NOT NULL,
    "item_no" INTEGER NOT NULL,

    CONSTRAINT "adr_ground_item_pkey" PRIMARY KEY ("version_id","reference_id","item_no")
);

-- CreateTable
CREATE TABLE "adr_technology" (
    "version_id" UUID NOT NULL,
    "technology_id" UUID NOT NULL,

    CONSTRAINT "adr_technology_pkey" PRIMARY KEY ("version_id","technology_id")
);

-- CreateTable
CREATE TABLE "adr_system" (
    "version_id" UUID NOT NULL,
    "system_id" UUID NOT NULL,

    CONSTRAINT "adr_system_pkey" PRIMARY KEY ("version_id","system_id")
);

-- CreateIndex
CREATE INDEX "adr_technology_technology_idx" ON "adr_technology"("technology_id");

-- CreateIndex
CREATE INDEX "adr_system_system_idx" ON "adr_system"("system_id");

-- AddForeignKey
ALTER TABLE "adr" ADD CONSTRAINT "adr_artifact_id_fkey" FOREIGN KEY ("artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr" ADD CONSTRAINT "adr_superseded_by_artifact_id_fkey" FOREIGN KEY ("superseded_by_artifact_id") REFERENCES "artifact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr_ground_item" ADD CONSTRAINT "adr_ground_item_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr_ground_item" ADD CONSTRAINT "adr_ground_item_reference_id_fkey" FOREIGN KEY ("reference_id") REFERENCES "artifact_reference"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr_technology" ADD CONSTRAINT "adr_technology_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr_technology" ADD CONSTRAINT "adr_technology_technology_id_fkey" FOREIGN KEY ("technology_id") REFERENCES "technology"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr_system" ADD CONSTRAINT "adr_system_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "artifact_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adr_system" ADD CONSTRAINT "adr_system_system_id_fkey" FOREIGN KEY ("system_id") REFERENCES "system"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "adr" ADD CONSTRAINT "adr_not_self_superseded" CHECK ("superseded_by_artifact_id" IS NULL OR "superseded_by_artifact_id" <> "artifact_id");
ALTER TABLE "adr_ground_item" ADD CONSTRAINT "adr_ground_item_no_positive" CHECK ("item_no" > 0);
