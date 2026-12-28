import type { AttendancePeriod } from "@/views/attendance-import/import-files";

export const departments = [
  { name: "Pavilion Resto (Service)", unit: "Avelis Surabaya", device: "Face ID Surabaya 01" },
  { name: "Pastry", unit: "Avelis Sidoarjo", device: "Face ID Sidoarjo 01" },
  { name: "Engineering", unit: "Avelis Surabaya", device: "Face ID Surabaya 01" },
];

const names = [
  "Arga Prasetya", "Dimas Wicaksono", "Rafi Mahendra", "Nadia Pertiwi", "Dewi Anggraini",
  "Fajar Nugraha", "Rani Setiawan", "Bayu Ramadhan", "Siti Rahma", "Rizky Aditya",
  "Anisa Putri", "Yoga Saputra", "Intan Larasati", "Melati Pramesti", "Nanda Wijaya",
  "Bima Prakoso", "Citra Permata", "Galih Maulana", "Ayu Kinasih", "Tegar Firmansyah",
  "Laras Wulandari", "Reno Kurnia", "Mira Salsabila",
];
export type Department = typeof departments[number];
export type Employee = { nip: string; name: string; department: Department };

export const demoEmployees: Employee[] = names.map((name, index) => ({
  name,
  nip: String(index === 0 ? 83 : 1926 + index),
  department: departments[index < 13 ? 0 : 1],
}));

export type RecapDepartment = { id: string; name: string; unitId: string; unit: string };
export type RecapEmployee = { id: string; nip: string; name: string; department: RecapDepartment };
export type RecapScan = { id: string; scannedAt: string; io: number; device: string };
export type RecapShift = {
  id: string;
  start: string | null;
  end: string | null;
  sourceDepartment: RecapDepartment;
  department: RecapDepartment;
  corrected: boolean;
  needsCorrection: boolean;
  scans: RecapScan[];
};
export type RecapRow = { employee: RecapEmployee; shifts: Record<string, RecapShift> };
export type RecapData = {
  periods: AttendancePeriod[];
  period: AttendancePeriod | null;
  departments: RecapDepartment[];
  rows: RecapRow[];
};
type ShiftTimes = { start: string; endDate: string; end: string };
export type RecapChange = { action: "department"; departmentId: string }
  | { action: "correction"; start: string; endDate: string; end: string }
  | { action: "edit"; departmentId?: string; correction?: ShiftTimes };

type NewShift = { employeeId: string; periodId: string; date: string; departmentId: string; correction: ShiftTimes };

export function datesFor(period: AttendancePeriod) {
  const dates: string[] = [];
  const date = new Date(period.startDate);
  const end = new Date(period.endDate);
  while (date <= end) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return dates;
}

export function summarize(rows: RecapRow[]) {
  let shifts = 0;
  let corrections = 0;
  for (const row of rows) {
    for (const shift of Object.values(row.shifts)) {
      shifts++;
      if (shift.needsCorrection) corrections++;
    }
  }
  return { shifts, corrections };
}

export const fullDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "UTC" });
export const monthFormat = new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" });
const jakartaOffset = 7 * 60 * 60 * 1000;

export function localDateTime(timestamp: string) {
  return new Date(new Date(timestamp).valueOf() + jakartaOffset).toISOString();
}

export function formatTime(timestamp: string | null) {
  return timestamp ? localDateTime(timestamp).slice(11, 19) : "—";
}

export function formatScan(timestamp: string) {
  const local = localDateTime(timestamp);
  return `${local.slice(0, 10).split("-").reverse().join("-")} ${local.slice(11, 19)}`;
}

export function duration(start: string | null, end: string | null) {
  if (!start || !end) return "—";
  const elapsed = Math.floor((new Date(end).valueOf() - new Date(start).valueOf()) / 60_000);
  if (elapsed < 0) return "—";
  return `${Math.floor(elapsed / 60)} jam ${elapsed % 60} menit`;
}

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "Permintaan gagal. Silakan coba lagi.");
  return data as T;
}

export async function loadRecap(periodId: string, signal?: AbortSignal) {
  const response = await fetch(`/api/attendance-recap${periodId ? `?periodId=${encodeURIComponent(periodId)}` : ""}`, { cache: "no-store", signal });
  return readResponse<RecapData>(response);
}

export async function saveRecapShift(request: { id: string; change: RecapChange } | { change: NewShift }) {
  const path = "id" in request ? `/${encodeURIComponent(request.id)}` : "";
  const response = await fetch(`/api/attendance-recap${path}`, {
    method: "id" in request ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request.change),
  });
  return readResponse<RecapShift>(response);
}
