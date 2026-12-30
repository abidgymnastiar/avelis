export const periods = [
  { id: "all", label: "1 Nov 2026 – 31 Des 2026" },
  { id: "nov", label: "1 Nov 2026 – 30 Nov 2026" },
  { id: "dec", label: "1 Des 2026 – 31 Des 2026" },
] as const;

type Period = (typeof periods)[number]["id"];

const firstNames = [
  "Arga", "Nadia", "Dimas", "Laras", "Rafi", "Dewi", "Fajar", "Rani", "Bayu", "Siti",
  "Rizky", "Anisa", "Yoga", "Intan", "Bima", "Citra", "Galih", "Ayu", "Tegar", "Mira",
];
const lastNames = [
  "Prasetya", "Wicaksono", "Pertiwi", "Aditya", "Ramadan",
  "Wijaya", "Anggraini", "Saputra", "Rahma", "Mahendra",
];

type Sample = {
  nip: string;
  name: string;
  department: string;
  unit: string;
  shifts: number;
  corrections: number;
};

const surabaya = "Avelis Surabaya";
const sidoarjo = "Avelis Sidoarjo";
const sampleCorrections = [0, 1, 1, 2, 1, 0, 1, 2, 1, 1, 2, 1, 1, 0, 2, 1, 1, 1];

function sampleTeam(department: string, unit: string, first: number, count: number, shifts: number): Sample[] {
  return Array.from({ length: count }, (_, index) => {
    const id = first + index;
    return {
      nip: String(3000 + id),
      name: `${firstNames[id % firstNames.length]} ${lastNames[Math.floor(id / firstNames.length)]}`,
      department,
      unit,
      shifts: Math.floor(shifts / count) + Number(index < shifts % count),
      corrections: sampleCorrections[id % sampleCorrections.length],
    };
  });
}

const samples: Sample[] = [
  { nip: "2295", name: "Renanda Michael Pasha", department: "Audio Visual (Banquet)", unit: surabaya, shifts: 17, corrections: 0 },
  { nip: "767", name: "Rochman Heriyanto", department: "Audio Visual (Banquet)", unit: surabaya, shifts: 1, corrections: 0 },
  { nip: "1239", name: "Wardi", department: "Audio Visual (Banquet)", unit: surabaya, shifts: 1, corrections: 0 },
  ...sampleTeam("Banquet Service", surabaya, 0, 96, 723),
  { nip: "2234", name: "Nadia Putri", department: "Culinary (Ex. Lounge)", unit: surabaya, shifts: 19, corrections: 1 },
  ...sampleTeam("Housekeeping", sidoarjo, 96, 84, 1019),
];

export const units = [...new Set(samples.map((item) => item.unit))];
export const departments = [...new Map(samples.map((item) => [item.department, item.unit])).entries()];

// Tarif simulasi per shift. Pertahankan pecahan rupiah sampai tiap komponen dihitung.
const rate = 211_551.84;

export function calculatePayroll(shifts: number, bpjs = 0) {
  const salary = shifts * rate;
  const total = salary + bpjs;
  const managementFee = total * 0.055;
  const dpp = managementFee * 11 / 12;
  const ppn = dpp * 0.12;
  const pph23 = managementFee * 0.02;

  return {
    rate,
    salary: Math.round(salary),
    bpjs,
    total: Math.round(total),
    managementFee: Math.round(managementFee),
    dpp: Math.round(dpp),
    ppn: Math.round(ppn),
    pph23: Math.round(pph23),
    grandTotal: Math.round(total + managementFee + ppn - pph23),
  };
}

export const payrollColumns = [
  { key: "rate", label: "Gaji Pokok" },
  { key: "salary", label: "Total Salary" },
  { key: "bpjs", label: "BPJS TK (JKK, JKM)" },
  { key: "total", label: "Total" },
  { key: "managementFee", label: "Management Fee 5,5%" },
  { key: "dpp", label: "DPP" },
  { key: "ppn", label: "PPN 12%" },
  { key: "pph23", label: "PPh 23" },
  { key: "grandTotal", label: "Grand Total" },
] as const;

export function payrollFor(period: Period) {
  return samples.map((item, index) => {
    const november = Math.floor((item.shifts + index % 2) / 2);
    const shifts = period === "all" ? item.shifts : period === "nov" ? november : item.shifts - november;
    const novemberCorrections = Math.min(november, Math.ceil(item.corrections / 2));
    const corrections = period === "all" ? item.corrections : period === "nov" ? novemberCorrections : item.corrections - novemberCorrections;
    return { ...item, shifts, corrections, role: "On Call", ...calculatePayroll(shifts) };
  }).filter((item) => item.shifts > 0);
}

export type PayrollRow = ReturnType<typeof payrollFor>[number];

export function totals(rows: PayrollRow[]) {
  const sum = { shifts: 0, corrections: 0, ...calculatePayroll(0) };
  for (const row of rows) {
    sum.shifts += row.shifts;
    sum.corrections += row.corrections;
    for (const { key } of payrollColumns) {
      if (key !== "rate") sum[key] += row[key];
    }
  }
  return sum;
}

const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export const number = (value: number) => numberFormat.format(value);
export const rupiah = (value: number) => `Rp${number(value)}`;
