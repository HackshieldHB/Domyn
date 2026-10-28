-- CreateEnum
CREATE TYPE "PlantSystem" AS ENUM ('HVAC', 'ELECTRICAL', 'LIGHTING', 'PLUMBING', 'VERTICAL_TRANSPORT', 'FIRE_INVENTORY', 'ACCESS', 'VIDEO', 'OTHER');

-- CreateEnum
CREATE TYPE "AssetCondition" AS ENUM ('IN_SERVICE', 'OUT_OF_SERVICE', 'FAULT');

-- CreateEnum
CREATE TYPE "AlarmSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "MeterKind" AS ENUM ('ENERGY', 'WATER');

-- CreateEnum
CREATE TYPE "MaintenanceState" AS ENUM ('DUE', 'DONE', 'SKIPPED');

-- CreateEnum
CREATE TYPE "InspectionResult" AS ENUM ('PASS', 'ATTENTION', 'FAIL');

-- CreateTable
CREATE TABLE "PlantAsset" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "locationId" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "system" "PlantSystem" NOT NULL,
    "condition" "AssetCondition" NOT NULL DEFAULT 'IN_SERVICE',
    "areaNote" TEXT,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlantAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuildingAlarm" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "assetId" TEXT,
    "severity" "AlarmSeverity" NOT NULL,
    "message" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "raisedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedById" TEXT,
    "clearedAt" TIMESTAMP(3),
    "clearedById" TEXT,

    CONSTRAINT "BuildingAlarm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenancePlan" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "everyDays" INTEGER NOT NULL,
    "nextDue" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaintenancePlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceTask" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "planId" TEXT,
    "title" TEXT NOT NULL,
    "state" "MaintenanceState" NOT NULL DEFAULT 'DUE',
    "dueOn" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "notes" TEXT,
    "closedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaintenanceTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UtilityMeter" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "MeterKind" NOT NULL,
    "unit" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UtilityMeter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeterReading" (
    "id" TEXT NOT NULL,
    "meterId" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeterReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inspection" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "result" "InspectionResult" NOT NULL,
    "notes" TEXT NOT NULL,
    "inspectedAt" TIMESTAMP(3) NOT NULL,
    "inspectorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Inspection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlantAsset_buildingId_code_key" ON "PlantAsset"("buildingId", "code");
CREATE INDEX "PlantAsset_buildingId_idx" ON "PlantAsset"("buildingId");
CREATE INDEX "BuildingAlarm_buildingId_raisedAt_idx" ON "BuildingAlarm"("buildingId", "raisedAt");
CREATE INDEX "MaintenancePlan_assetId_idx" ON "MaintenancePlan"("assetId");
CREATE INDEX "MaintenanceTask_assetId_dueOn_idx" ON "MaintenanceTask"("assetId", "dueOn");
CREATE UNIQUE INDEX "UtilityMeter_buildingId_code_key" ON "UtilityMeter"("buildingId", "code");
CREATE INDEX "UtilityMeter_buildingId_idx" ON "UtilityMeter"("buildingId");
CREATE INDEX "MeterReading_meterId_readAt_idx" ON "MeterReading"("meterId", "readAt");
CREATE INDEX "Inspection_locationId_inspectedAt_idx" ON "Inspection"("locationId", "inspectedAt");

-- AddForeignKey
ALTER TABLE "PlantAsset" ADD CONSTRAINT "PlantAsset_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlantAsset" ADD CONSTRAINT "PlantAsset_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "RestroomLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BuildingAlarm" ADD CONSTRAINT "BuildingAlarm_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BuildingAlarm" ADD CONSTRAINT "BuildingAlarm_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "PlantAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BuildingAlarm" ADD CONSTRAINT "BuildingAlarm_acknowledgedById_fkey" FOREIGN KEY ("acknowledgedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BuildingAlarm" ADD CONSTRAINT "BuildingAlarm_clearedById_fkey" FOREIGN KEY ("clearedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaintenancePlan" ADD CONSTRAINT "MaintenancePlan_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "PlantAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaintenanceTask" ADD CONSTRAINT "MaintenanceTask_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "PlantAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MaintenanceTask" ADD CONSTRAINT "MaintenanceTask_planId_fkey" FOREIGN KEY ("planId") REFERENCES "MaintenancePlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MaintenanceTask" ADD CONSTRAINT "MaintenanceTask_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UtilityMeter" ADD CONSTRAINT "UtilityMeter_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MeterReading" ADD CONSTRAINT "MeterReading_meterId_fkey" FOREIGN KEY ("meterId") REFERENCES "UtilityMeter"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MeterReading" ADD CONSTRAINT "MeterReading_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "RestroomLocation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Inspection" ADD CONSTRAINT "Inspection_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
