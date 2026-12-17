export const attendanceCategories = [
  { key: "present", label: "Hadir", tone: "blue", color: "#1181f1" },
  { key: "leave", label: "Izin", tone: "orange", color: "#45b982" },
  { key: "sickWithoutNote", label: "Sakit (Tanpa Surat)", tone: "violet", color: "#f1c140" },
  { key: "sickWithNote", label: "Sakit (Dengan Surat)", tone: "violet", color: "#ef942f" },
  { key: "absent", label: "Tanpa Keterangan", tone: "red", color: "#ed8190" },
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
  month: string,
  counts: [number, number, number, number, number][],
) {
  const units = departments.map((department, index): UnitAttendance => {
    const [present, leave, sickWithoutNote, sickWithNote, absent] = counts[index];
    return { ...department, attendance: { present, leave, sickWithoutNote, sickWithNote, absent } };
  });
  const attendance: Attendance = { present: 0, leave: 0, sickWithoutNote: 0, sickWithNote: 0, absent: 0 };
  for (const unit of units) {
    for (const { key } of attendanceCategories) attendance[key] += unit.attendance[key];
  }

  return {
    id,
    label,
    month,
    units,
    attendance,
    totalDays: totalAttendance(attendance),
    employees: units.reduce((total, unit) => total + unit.employees, 0),
  };
}

export type DashboardPeriod = ReturnType<typeof period>;

export const dashboardPeriods = [
  period("2026-11", "November 2026", "Nov", [
    [84, 3, 0, 0, 9], [72, 3, 0, 0, 9], [93, 4, 0, 0, 14],
    [66, 2, 0, 0, 9], [54, 3, 0, 0, 10], [48, 2, 0, 0, 8],
  ]),
  period("2026-10", "Oktober 2026", "Okt", [
    [87, 2, 1, 0, 6], [72, 2, 1, 3, 6], [94, 4, 0, 2, 11],
    [66, 3, 0, 1, 7], [54, 3, 2, 0, 8], [47, 4, 0, 1, 6],
  ]),
  period("2026-09", "September 2026", "Sep", [
    [82, 4, 1, 1, 8], [70, 4, 0, 1, 9], [94, 4, 0, 1, 12],
    [67, 3, 0, 0, 7], [53, 4, 2, 0, 8], [43, 4, 1, 0, 10],
  ]),
  period("2026-08", "Agustus 2026", "Agu", [
    [84, 3, 1, 0, 8], [73, 3, 0, 2, 6], [96, 5, 0, 0, 10],
    [67, 2, 0, 1, 7], [57, 3, 0, 0, 7], [48, 2, 0, 0, 8],
  ]),
  period("2026-07", "Juli 2026", "Jul", [
    [83, 3, 1, 1, 8], [70, 4, 1, 1, 8], [92, 5, 1, 0, 13],
    [66, 3, 0, 1, 7], [54, 4, 0, 1, 8], [47, 3, 0, 0, 8],
  ]),
  period("2026-06", "Juni 2026", "Jun", [
    [85, 2, 1, 0, 8], [74, 2, 1, 0, 7], [98, 4, 0, 1, 8],
    [67, 3, 0, 0, 7], [57, 2, 0, 1, 7], [47, 3, 0, 1, 7],
  ]),
];

export const activities = [
  { title: "Import Data Face ID", detail: "1.256 data absensi berhasil diimpor.", time: "16 Nov, 09:24", icon: "import", tone: "green" },
  { title: "Koreksi Absensi", detail: "3 pengajuan menunggu persetujuan.", time: "15 Nov, 16:30", icon: "correction", tone: "violet" },
  { title: "Pengajuan Izin", detail: "2 pengajuan izin baru diterima.", time: "15 Nov, 10:12", icon: "leave", tone: "blue" },
  { title: "Proses Penggajian", detail: "Penggajian periode Oktober 2026 selesai.", time: "12 Nov, 14:05", icon: "payroll", tone: "green" },
  { title: "Rekap Absensi", detail: "Rekap untuk 6 unit kerja diperbarui.", time: "10 Nov, 11:20", icon: "recap", tone: "blue" },
] as const;

export const payrollPreview = {
  period: "Oktober 2026",
  steps: [
    { label: "Persiapan Data", detail: "Data absensi dan komponen gaji telah diperiksa." },
    { label: "Proses Penggajian", detail: "Perhitungan gaji periode ini telah selesai." },
    { label: "Selesai", detail: "Slip gaji periode ini siap diakses." },
  ],
};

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
