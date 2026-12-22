-- CreateTable
CREATE TABLE "WorkUnit" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "WorkUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "workUnitId" TEXT NOT NULL,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "nip" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" TEXT,
    "departmentId" TEXT NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "workUnitId" TEXT NOT NULL,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendancePeriod" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,

    CONSTRAINT "AttendancePeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceImport" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileContent" BYTEA NOT NULL,
    "sheet" TEXT NOT NULL,
    "headers" TEXT[],
    "previewRows" JSONB NOT NULL,
    "importedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalRows" INTEGER NOT NULL,
    "importedRows" INTEGER NOT NULL,
    "duplicateRows" INTEGER NOT NULL,
    "invalidRows" INTEGER NOT NULL,
    "periodId" TEXT NOT NULL,

    CONSTRAINT "AttendanceImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceScan" (
    "id" TEXT NOT NULL,
    "scanKey" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "importId" TEXT NOT NULL,
    "scannedAt" TIMESTAMPTZ(3) NOT NULL,
    "pin" TEXT NOT NULL,
    "verification" TEXT,
    "io" INTEGER NOT NULL,
    "workcode" TEXT,
    "rawData" JSONB NOT NULL,

    CONSTRAINT "AttendanceScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkUnit_name_key" ON "WorkUnit"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Department_workUnitId_sourceName_key" ON "Department"("workUnitId", "sourceName");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_nip_key" ON "Employee"("nip");

-- CreateIndex
CREATE INDEX "Employee_departmentId_idx" ON "Employee"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "Device_serialNumber_key" ON "Device"("serialNumber");

-- CreateIndex
CREATE INDEX "Device_workUnitId_idx" ON "Device"("workUnitId");

-- CreateIndex
CREATE UNIQUE INDEX "AttendancePeriod_startDate_endDate_key" ON "AttendancePeriod"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "AttendanceImport_periodId_idx" ON "AttendanceImport"("periodId");

-- CreateIndex
CREATE INDEX "AttendanceImport_importedAt_idx" ON "AttendanceImport"("importedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceScan_scanKey_key" ON "AttendanceScan"("scanKey");

-- CreateIndex
CREATE INDEX "AttendanceScan_employeeId_scannedAt_idx" ON "AttendanceScan"("employeeId", "scannedAt");

-- CreateIndex
CREATE INDEX "AttendanceScan_departmentId_scannedAt_idx" ON "AttendanceScan"("departmentId", "scannedAt");

-- CreateIndex
CREATE INDEX "AttendanceScan_importId_idx" ON "AttendanceScan"("importId");

-- CreateIndex
CREATE INDEX "AttendanceScan_deviceId_idx" ON "AttendanceScan"("deviceId");

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_workUnitId_fkey" FOREIGN KEY ("workUnitId") REFERENCES "WorkUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_workUnitId_fkey" FOREIGN KEY ("workUnitId") REFERENCES "WorkUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceImport" ADD CONSTRAINT "AttendanceImport_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "AttendancePeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceScan" ADD CONSTRAINT "AttendanceScan_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceScan" ADD CONSTRAINT "AttendanceScan_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceScan" ADD CONSTRAINT "AttendanceScan_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceScan" ADD CONSTRAINT "AttendanceScan_importId_fkey" FOREIGN KEY ("importId") REFERENCES "AttendanceImport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
