export const attendanceCategories = [
  { key: "present", label: "Hadir", tone: "blue", color: "#1181f1" },
  { key: "leave", label: "Izin", tone: "orange", color: "#ffad3e" },
  { key: "sickWithoutNote", label: "Sakit (Tanpa Surat)", tone: "violet", color: "#b18bf7" },
  { key: "sickWithNote", label: "Sakit (Dengan Surat)", tone: "violet", color: "#9767ee" },
  { key: "absent", label: "Tanpa Keterangan", tone: "red", color: "#ff5571" },
] as const;

type AttendanceKey = (typeof attendanceCategories)[number]["key"];
type Attendance = Record<AttendanceKey, number>;

export type UnitAttendance = {
  name: string;
  employees: number;
  attendance: Attendance;
};

const departments = [
  { name: "Front Office", employees: 32 },
  { name: "Housekeeping", employees: 28 },
  { name: "Food & Beverage", employees: 36 },
  { name: "Engineering", employees: 24 },
  { name: "Finance", employees: 20 },
  { name: "Human Resources", employees: 16 },
];

function period(
  id: string,
  label: string,
  trend: number[],
  counts: [number, number, number, number, number][],
) {
  return {
    id,
    label,
    trend,
    units: departments.map((department, index): UnitAttendance => {
      const [present, leave, sickWithoutNote, sickWithNote, absent] = counts[index];
      return { ...department, attendance: { present, leave, sickWithoutNote, sickWithNote, absent } };
    }),
  };
}

export const dashboardPeriods = [
  period("2026-11", "November 2026", [82.1, 85, 86.5, 84.6], [
    [84, 3, 0, 0, 9], [72, 3, 0, 0, 9], [93, 4, 0, 0, 14],
    [66, 2, 0, 0, 9], [54, 3, 0, 0, 10], [48, 2, 0, 0, 8],
  ]),
  period("2026-10", "Oktober 2026", [79.4, 83.2, 84.7, 85.2], [
    [87, 2, 1, 0, 6], [72, 2, 1, 3, 6], [94, 4, 0, 2, 11],
    [66, 3, 0, 1, 7], [54, 3, 2, 0, 8], [47, 4, 0, 1, 6],
  ]),
  period("2026-09", "September 2026", [80.2, 79.8, 82.6, 83], [
    [82, 4, 1, 1, 8], [70, 4, 0, 1, 9], [94, 4, 0, 1, 12],
    [67, 3, 0, 0, 7], [53, 4, 2, 0, 8], [43, 4, 1, 0, 10],
  ]),
];

export const activities = [
  { title: "Import Data Face ID berhasil", detail: "1.256 data diproses", time: "Hari ini, 08:30", icon: "import", tone: "blue" },
  { title: "Proses penggajian periode Oktober 2026 diselesaikan", time: "Kemarin, 16:20", icon: "payroll", tone: "green" },
  { title: "Koreksi absensi diajukan", detail: "3 pengajuan menunggu persetujuan", time: "Kemarin, 10:15", icon: "correction", tone: "violet" },
  { title: "Rekap absensi diperbarui", detail: "6 unit kerja tercakup", time: "25 Nov, 14:40", icon: "recap", tone: "blue" },
  { title: "Pengajuan izin diterima", detail: "2 pengajuan izin baru", time: "25 Nov, 09:20", icon: "leave", tone: "orange" },
] as const;

const percentFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatPercent(value: number) {
  return value === 0 ? "0%" : `${percentFormatter.format(value)}%`;
}

export function totalAttendance(attendance: Attendance) {
  return Object.values(attendance).reduce((total, count) => total + count, 0);
}

export function percentage(count: number, total: number) {
  return total ? count / total * 100 : 0;
}
