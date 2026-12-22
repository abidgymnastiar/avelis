import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { syncAttendanceForEmployees } from "@/lib/attendance-recap/sync";
import { Prisma } from "@/src/generated/prisma/client";

export class PeriodError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

export async function requirePeriodSession(request: Request) {
  if (!(await auth())?.user) throw new PeriodError("Silakan masuk terlebih dahulu.", 401);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) throw new PeriodError("Asal permintaan tidak diizinkan.", 403);
}

export function periodErrorResponse(error: unknown) {
  if (error instanceof PeriodError) return Response.json({ message: error.message }, { status: error.status });
  console.error("Attendance period failed:", error);
  return Response.json({ message: "Periode gagal diproses. Silakan coba lagi." }, { status: 500 });
}

function readDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new PeriodError("Tanggal periode tidak valid.");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) throw new PeriodError("Tanggal periode tidak valid.");
  return date;
}

const usage = { select: { imports: true, attendances: true } } as const;

async function findPeriod(id: string) {
  const period = await prisma.attendancePeriod.findUnique({
    where: { id },
    select: { id: true, startDate: true, endDate: true, _count: usage },
  });
  if (!period) throw new PeriodError("Periode tidak ditemukan.", 404);
  return period;
}

export async function updatePeriod(id: string, input: unknown) {
  const body = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) throw new PeriodError("Nama periode wajib diisi.");
  if (name.length > 100) throw new PeriodError("Nama periode maksimal 100 karakter.");
  const startDate = readDate(body.startDate);
  const endDate = readDate(body.endDate);
  if (startDate > endDate) throw new PeriodError("Tanggal akhir harus sama dengan atau setelah tanggal mulai.");

  const period = await findPeriod(id);
  const datesChanged = period.startDate.valueOf() !== startDate.valueOf() || period.endDate.valueOf() !== endDate.valueOf();
  if (datesChanged && (period._count.imports || period._count.attendances)) {
    throw new PeriodError("Tanggal periode tidak dapat diubah karena sudah memiliki data import atau absensi. Anda hanya dapat mengubah nama periode.", 409);
  }

  try {
    await prisma.attendancePeriod.update({ where: { id }, data: { name, startDate, endDate } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new PeriodError("Periode dengan tanggal yang sama sudah ada.", 409);
    }
    throw error;
  }
}

export async function deletePeriod(id: string) {
  await findPeriod(id);
  // Only period data goes: imports, scans and daily attendance. Employees, departments,
  // devices and work units are shared master data and stay for other periods.
  await prisma.$transaction(async (tx) => {
    const scans = await tx.attendanceScan.findMany({
      where: { attendanceImport: { periodId: id } },
      distinct: ["employeeId"],
      select: { employeeId: true },
    });
    await tx.attendance.deleteMany({ where: { periodId: id } });
    await tx.attendanceScan.deleteMany({ where: { attendanceImport: { periodId: id } } });
    await tx.attendanceImport.deleteMany({ where: { periodId: id } });
    await tx.attendancePeriod.delete({ where: { id } });
    // Remaining scans of these employees may belong to other periods; rebuild their daily records.
    await syncAttendanceForEmployees(tx, scans.map(({ employeeId }) => employeeId));
  }, { timeout: 60_000 });
}
