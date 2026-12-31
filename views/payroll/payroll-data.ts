import type { RecapRow } from "../attendance-recap/recap-data";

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

// Count each shift under its effective department, including recap corrections.
export function payrollFor(rows: RecapRow[]) {
  return rows.flatMap(({ employee, shifts }) => {
    const assignments = new Map<string, {
      department: RecapRow["employee"]["department"];
      shifts: number;
      corrections: number;
    }>();
    for (const shift of Object.values(shifts)) {
      const assignment = assignments.get(shift.department.id) ?? {
        department: shift.department, shifts: 0, corrections: 0,
      };
      assignment.shifts++;
      assignment.corrections += Number(shift.needsCorrection);
      assignments.set(shift.department.id, assignment);
    }
    return [...assignments.values()].map(({ department, shifts, corrections }) => ({
      id: JSON.stringify([employee.id, department.id]),
      employeeId: employee.id,
      nip: employee.nip,
      name: employee.name,
      departmentId: department.id,
      department: department.name,
      unitId: department.unitId,
      unit: department.unit,
      shifts,
      corrections,
      role: "On Call",
      ...calculatePayroll(shifts),
    }));
  });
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
