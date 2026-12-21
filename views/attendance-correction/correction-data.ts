import { demoEmployees, type Employee } from "../attendance-recap/recap-data";

export const statusLabels = {
  needed: "Perlu Koreksi",
  pending: "Menunggu Validasi",
  completed: "Selesai",
};
export type Status = keyof typeof statusLabels;

export const reasons = [
  "Tidak scan keluar",
  "Tidak scan masuk",
  "Durasi tidak sesuai",
  "Kesalahan perangkat",
  "Lainnya",
] as const;
export type Reason = typeof reasons[number];

export type CorrectionInput = {
  employee: Employee;
  date: string;
  start: string;
  end: string;
  reason: Reason;
  note: string;
};

export type Correction = Omit<CorrectionInput, "start" | "end"> & {
  id: number;
  original: { start: string; end: string };
  proposal?: { start: string; end: string };
  status: Status;
  audit: { action: string; at: string }[];
};

const initialStatuses: Status[] = [
  ...Array<Status>(8).fill("needed"),
  ...Array<Status>(3).fill("pending"),
  ...Array<Status>(12).fill("completed"),
];
const issues = [reasons[0], reasons[1], reasons[2], reasons[3]];

export const sampleCorrections: Correction[] = demoEmployees.map((employee, index) => {
  const date = `2026-11-${18 + index % 13}`;
  const reason = issues[index % issues.length];
  const status = initialStatuses[index];
  return {
    id: index + 1,
    employee,
    date,
    reason,
    note: index === 0 ? "Karyawan lupa melakukan scan keluar." : "",
    original: {
      start: reason === reasons[1] ? "" : "08:00",
      end: reason === reasons[0] ? "" : reason === reasons[2] ? "12:00" : "17:00",
    },
    proposal: status === "needed" ? undefined : { start: "08:00", end: "17:00" },
    status,
    audit: status === "needed" ? [] : [
      { action: "Koreksi disimpan", at: `${date}T18:24:00+07:00` },
      ...(status === "completed" ? [{ action: "Koreksi divalidasi", at: `${date}T19:10:00+07:00` }] : []),
    ],
  };
});

const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" });
export const auditDate = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
});

export function formatWorkDate(date: string, long = false) {
  return (long ? longDate : shortDate).format(new Date(date));
}
