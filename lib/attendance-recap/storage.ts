import { prisma } from "@/lib/prisma";
import { Prisma } from "@/src/generated/prisma/client";
import type { RecapData, RecapDepartment, RecapRow, RecapShift } from "@/views/attendance-recap/recap-data";
import { syncAttendanceForEmployees } from "./sync";

export class RecapError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

const departmentSelect = {
  id: true, name: true, workUnit: { select: { id: true, name: true } },
} satisfies Prisma.DepartmentSelect;
const periodSelect = { id: true, name: true, startDate: true, endDate: true } satisfies Prisma.AttendancePeriodSelect;
const attendanceSelect = {
  id: true, workDate: true, needsCorrection: true,
  correctedCheckIn: true, correctedCheckOut: true,
  employee: { select: { id: true, nip: true, name: true, department: { select: departmentSelect } } },
  department: { select: departmentSelect },
  departmentOverride: { select: departmentSelect },
  checkInScan: { select: { scannedAt: true } },
  checkOutScan: { select: { scannedAt: true } },
  scans: {
    select: { id: true, scannedAt: true, io: true, device: { select: { name: true } } },
    orderBy: [{ scannedAt: "asc" }, { io: "asc" }],
  },
} satisfies Prisma.AttendanceSelect;

type StoredDepartment = Prisma.DepartmentGetPayload<{ select: typeof departmentSelect }>;
type StoredPeriod = Prisma.AttendancePeriodGetPayload<{ select: typeof periodSelect }>;
type StoredAttendance = Prisma.AttendanceGetPayload<{ select: typeof attendanceSelect }>;

function serializeDepartment(department: StoredDepartment): RecapDepartment {
  return { id: department.id, name: department.name, unitId: department.workUnit.id, unit: department.workUnit.name };
}

function serializePeriod(period: StoredPeriod) {
  return { id: period.id, name: period.name, startDate: period.startDate.toISOString().slice(0, 10), endDate: period.endDate.toISOString().slice(0, 10) };
}

function serializeShift(attendance: StoredAttendance): RecapShift {
  const start = attendance.correctedCheckIn ?? attendance.checkInScan?.scannedAt ?? null;
  const end = attendance.correctedCheckOut ?? attendance.checkOutScan?.scannedAt ?? null;
  const corrected = Boolean(attendance.correctedCheckIn && attendance.correctedCheckOut);
  return {
    id: attendance.id,
    start: start?.toISOString() ?? null,
    end: end?.toISOString() ?? null,
    sourceDepartment: serializeDepartment(attendance.department),
    department: serializeDepartment(attendance.departmentOverride ?? attendance.department),
    corrected,
    needsCorrection: !start || !end || end <= start || (!corrected && attendance.needsCorrection),
    scans: attendance.scans.map(({ id, scannedAt, io, device }) => ({ id, scannedAt: scannedAt.toISOString(), io, device: device.name })),
  };
}

export async function getRecapData(periodId: string | null): Promise<RecapData> {
  // Materialize scans imported before the recap migration, including existing installations.
  const pending = await prisma.attendanceScan.findMany({ where: { attendanceId: null }, distinct: ["employeeId"], select: { employeeId: true } });
  if (pending.length) await prisma.$transaction((tx) => syncAttendanceForEmployees(tx, pending.map(({ employeeId }) => employeeId)), { timeout: 60_000 });

  const [savedPeriods, savedDepartments] = await Promise.all([
    prisma.attendancePeriod.findMany({ select: periodSelect, orderBy: { startDate: "desc" } }),
    prisma.department.findMany({ select: departmentSelect, orderBy: [{ workUnit: { name: "asc" } }, { name: "asc" }] }),
  ]);
  const periods = savedPeriods.map(serializePeriod);
  const departments = savedDepartments.map(serializeDepartment);
  const selectedPeriod = periodId ? savedPeriods.find(({ id }) => id === periodId) : savedPeriods[0];
  if (periodId && !selectedPeriod) throw new RecapError("Periode absensi tidak ditemukan.", 404);
  if (!selectedPeriod) return { periods, departments, period: null, rows: [] };

  const attendance = await prisma.attendance.findMany({
    where: { periodId: selectedPeriod.id, active: true, workDate: { gte: selectedPeriod.startDate, lte: selectedPeriod.endDate } },
    select: attendanceSelect,
    orderBy: [{ employee: { name: "asc" } }, { workDate: "asc" }],
  });
  const rows = new Map<string, RecapRow>();
  for (const item of attendance) {
    const employee = item.employee;
    const row = rows.get(employee.id) ?? { employee: { ...employee, department: serializeDepartment(employee.department) }, shifts: {} };
    row.shifts[item.workDate.toISOString().slice(0, 10)] = serializeShift(item);
    rows.set(employee.id, row);
  }
  return { periods, departments, period: serializePeriod(selectedPeriod), rows: [...rows.values()] };
}

function parseLocalTime(date: string, time: unknown) {
  if (typeof time !== "string" || !/^\d{2}:\d{2}(?::\d{2})?$/.test(time) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new RecapError("Isi tanggal dan jam kerja yang valid.");
  }
  const normalized = time.length === 5 ? `${time}:00` : time;
  const timestamp = new Date(`${date}T${normalized}+07:00`);
  if (Number.isNaN(timestamp.valueOf()) || new Date(timestamp.valueOf() + 7 * 3600000).toISOString().slice(0, 19) !== `${date}T${normalized}`) {
    throw new RecapError("Isi tanggal dan jam kerja yang valid.");
  }
  return timestamp;
}

function parseCorrection(date: string, correction: unknown) {
  if (!correction || typeof correction !== "object" || !("start" in correction) || !("end" in correction) || !("endDate" in correction) || typeof correction.endDate !== "string") {
    throw new RecapError("Isi tanggal dan jam kerja yang valid.");
  }
  const correctedCheckIn = parseLocalTime(date, correction.start);
  const correctedCheckOut = parseLocalTime(correction.endDate, correction.end);
  if (correctedCheckOut <= correctedCheckIn) throw new RecapError("Jam keluar harus setelah jam masuk.");
  return { correctedCheckIn, correctedCheckOut };
}

export async function createAttendance(input: unknown): Promise<RecapShift> {
  if (!input || typeof input !== "object" || !("employeeId" in input) || typeof input.employeeId !== "string"
    || !("periodId" in input) || typeof input.periodId !== "string" || !("date" in input) || typeof input.date !== "string"
    || !("departmentId" in input) || typeof input.departmentId !== "string" || !("correction" in input)) {
    throw new RecapError("Data absensi tidak valid.");
  }
  const { employeeId, periodId, date, departmentId } = input;
  const times = parseCorrection(date, input.correction);
  const workDate = new Date(date);

  return prisma.$transaction(async (tx) => {
    // Use the same employee lock as scan imports before checking the workday.
    const [employee] = await tx.$queryRaw<{ departmentId: string }[]>`
      SELECT "departmentId" FROM "Employee" WHERE id = ${employeeId} FOR NO KEY UPDATE
    `;
    if (!employee) throw new RecapError("Karyawan tidak ditemukan.", 404);
    const period = await tx.attendancePeriod.findUnique({ where: { id: periodId }, select: periodSelect });
    if (!period || workDate < period.startDate || workDate > period.endDate) {
      throw new RecapError("Tanggal kerja di luar periode absensi.");
    }
    const department = await tx.department.findUnique({ where: { id: departmentId }, select: { id: true } });
    if (!department) throw new RecapError("Departemen tidak ditemukan.");

    const existing = await tx.attendance.findUnique({
      where: { employeeId_workDate: { employeeId, workDate } },
      select: { id: true, active: true },
    });
    if (existing?.active) throw new RecapError("Shift pada tanggal ini sudah ada. Muat ulang rekap untuk mengoreksinya.", 409);

    const data = {
      employeeId, periodId, workDate, ...times,
      departmentId: employee.departmentId,
      departmentOverrideId: departmentId === employee.departmentId ? null : departmentId,
      active: true, needsCorrection: false, checkInScanId: null, checkOutScanId: null,
    };
    const saved = existing
      ? await tx.attendance.update({ where: { id: existing.id }, data, select: attendanceSelect })
      : await tx.attendance.create({ data, select: attendanceSelect });
    return serializeShift(saved);
  });
}

export async function changeAttendance(id: string, input: unknown): Promise<RecapShift> {
  if (!input || typeof input !== "object" || !("action" in input)) throw new RecapError("Perubahan absensi tidak valid.");
  if (input.action !== "department" && input.action !== "correction" && input.action !== "edit") throw new RecapError("Perubahan absensi tidak valid.");
  const attendance = await prisma.attendance.findUnique({ where: { id, active: true }, select: { workDate: true, departmentId: true } });
  if (!attendance) throw new RecapError("Data absensi tidak ditemukan.", 404);
  const data: Prisma.AttendanceUncheckedUpdateInput = {};

  if (input.action === "department" || (input.action === "edit" && "departmentId" in input)) {
    if (!("departmentId" in input) || typeof input.departmentId !== "string") throw new RecapError("Pilih departemen yang valid.");
    const department = await prisma.department.findUnique({ where: { id: input.departmentId }, select: { id: true } });
    if (!department) throw new RecapError("Departemen tidak ditemukan.");
    data.departmentOverrideId = department.id === attendance.departmentId ? null : department.id;
  }

  if (input.action === "correction" || (input.action === "edit" && "correction" in input)) {
    const correction = input.action === "correction" ? input : "correction" in input ? input.correction : undefined;
    Object.assign(data, parseCorrection(attendance.workDate.toISOString().slice(0, 10), correction));
  }

  if (!Object.keys(data).length) throw new RecapError("Tidak ada perubahan absensi.");
  const updated = await prisma.attendance.update({ where: { id, active: true }, data, select: attendanceSelect });
  return serializeShift(updated);
}
