-- AlterTable
ALTER TABLE "AttendanceScan" ADD COLUMN     "attendanceId" TEXT;

-- CreateTable
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "departmentId" TEXT NOT NULL,
    "departmentOverrideId" TEXT,
    "checkInScanId" TEXT,
    "checkOutScanId" TEXT,
    "correctedCheckIn" TIMESTAMPTZ(3),
    "correctedCheckOut" TIMESTAMPTZ(3),
    "needsCorrection" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Attendance_periodId_workDate_idx" ON "Attendance"("periodId", "workDate");

-- CreateIndex
CREATE INDEX "Attendance_departmentId_idx" ON "Attendance"("departmentId");

-- CreateIndex
CREATE INDEX "Attendance_departmentOverrideId_idx" ON "Attendance"("departmentOverrideId");

-- CreateIndex
CREATE INDEX "Attendance_checkInScanId_idx" ON "Attendance"("checkInScanId");

-- CreateIndex
CREATE INDEX "Attendance_checkOutScanId_idx" ON "Attendance"("checkOutScanId");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_employeeId_workDate_key" ON "Attendance"("employeeId", "workDate");

-- CreateIndex
CREATE INDEX "AttendanceScan_attendanceId_idx" ON "AttendanceScan"("attendanceId");

-- AddForeignKey
ALTER TABLE "AttendanceScan" ADD CONSTRAINT "AttendanceScan_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "Attendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "AttendancePeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_departmentOverrideId_fkey" FOREIGN KEY ("departmentOverrideId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_checkInScanId_fkey" FOREIGN KEY ("checkInScanId") REFERENCES "AttendanceScan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_checkOutScanId_fkey" FOREIGN KEY ("checkOutScanId") REFERENCES "AttendanceScan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
