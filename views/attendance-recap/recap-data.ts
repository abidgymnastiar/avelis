export const periods = [
  { id: "2026-11-16", label: "16–30 November 2026", length: 15 },
  { id: "2026-11-01", label: "1–15 November 2026", length: 15 },
  { id: "2026-10-16", label: "16–31 Oktober 2026", length: 16 },
];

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
const shiftCounts = [9, 7, 9, 7, 7, 7, 6, 6, 6, 6, 6, 6, 6, 8, 8, 8, 7, 7, 7, 7, 7, 7, 7];

export type Department = typeof departments[number];
export type Employee = { nip: string; name: string; department: Department };
export type Shift = { start: string; end: string | null };
export type EmployeeRow = { employee: Employee; shifts: Record<string, Shift & { department: Department }> };
export type Selection = { employee: Employee; date: string; scan: Shift };
export type Period = typeof periods[number];

export const demoEmployees: Employee[] = names.map((name, index) => ({
  name,
  nip: String(index === 0 ? 83 : 1926 + index),
  department: departments[index < 13 ? 0 : 1],
}));

export function datesFor(period: Period) {
  return Array.from({ length: period.length }, (_, offset) => {
    const date = new Date(period.id);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  });
}

export function rowsFor(period: Period, dates: string[]): EmployeeRow[] {
  const periodIndex = periods.indexOf(period);
  return demoEmployees.map((employee, index) => {
    const count = shiftCounts[index] - (periodIndex > 0 && index % 3 === 0 ? 1 : 0);
    const shifts: EmployeeRow["shifts"] = {};
    for (let shift = 0; shift < count; shift++) {
      const date = dates[(2 + index * 3 + shift * 7 + periodIndex) % dates.length];
      const incomplete = shift === 0 && (index === 4 || index === 16);
      const minute = (index + shift + 1) % 13;
      shifts[date] = {
        start: `08:${String(minute).padStart(2, "0")}:15`,
        end: incomplete ? null : `17:${String(minute + 1).padStart(2, "0")}:11`,
        department: employee.department,
      };
    }
    return { employee, shifts };
  });
}

export function shiftKey(employee: Employee, date: string) {
  return `${employee.nip}/${date}`;
}

export function summarize(rows: EmployeeRow[]) {
  let shifts = 0;
  let corrections = 0;
  for (const row of rows) {
    for (const shift of Object.values(row.shifts)) {
      shifts++;
      if (!shift.end) corrections++;
    }
  }
  return { shifts, corrections };
}

export const fullDate = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "full",
  timeZone: "UTC",
});

export function duration(start: string, end: string) {
  const minutes = (time: string) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  };
  const elapsed = minutes(end) - minutes(start);
  return `${Math.floor(elapsed / 60)} jam ${elapsed % 60} menit`;
}
