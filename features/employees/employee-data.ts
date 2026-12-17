export const employeeStatuses = [
  { value: "active", label: "Aktif", tone: "green" },
  { value: "probation", label: "Masa Percobaan", tone: "amber" },
  { value: "inactive", label: "Nonaktif", tone: "slate" },
] as const;

export const employeeUnits = [
  "Front Office", "Housekeeping", "Food & Beverage", "Engineering", "Finance", "Human Resources",
] as const;

export type Employee = {
  id: string;
  name: string;
  role: string;
  unit: (typeof employeeUnits)[number];
  email: string;
  phone: string;
  joined: string;
  status: (typeof employeeStatuses)[number]["value"];
};

type EmployeeSample = [string, string, Employee["unit"], string, Employee["status"]];

const samples: EmployeeSample[] = [
  ["Nadia Putri", "Front Office Supervisor", "Front Office", "2023-01-09", "active"],
  ["Arif Pratama", "Resepsionis", "Front Office", "2024-02-12", "active"],
  ["Siti Rahma", "Housekeeping Supervisor", "Housekeeping", "2022-07-18", "active"],
  ["Dimas Wicaksono", "Room Attendant", "Housekeeping", "2026-11-02", "probation"],
  ["Fajar Nugraha", "Chef de Partie", "Food & Beverage", "2023-06-05", "active"],
  ["Dewi Lestari", "Staf Restoran", "Food & Beverage", "2026-10-19", "probation"],
  ["Raka Saputra", "Teknisi", "Engineering", "2024-08-26", "active"],
  ["Intan Maharani", "Staf Akuntansi", "Finance", "2023-09-04", "active"],
  ["Bima Kurniawan", "Staf Pembelian", "Finance", "2022-05-16", "inactive"],
  ["Rani Oktavia", "HR Officer", "Human Resources", "2024-03-11", "active"],
  ["Putra Adinata", "Teknisi", "Engineering", "2026-11-09", "probation"],
  ["Laras Amelia", "Staf Rekrutmen", "Human Resources", "2025-02-17", "active"],
];

export function employeeId(sequence: number) {
  return `AVL-${String(sequence).padStart(3, "0")}`;
}

export const sampleEmployees: Employee[] = samples.map(([name, role, unit, joined, status], index) => ({
  id: employeeId(index + 1),
  name,
  role,
  unit,
  email: `${name.toLowerCase().replaceAll(" ", ".")}@avelis.example`,
  phone: `08•• •••• ${1120 + index}`,
  joined,
  status,
}));
