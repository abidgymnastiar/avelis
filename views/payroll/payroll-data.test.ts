import assert from "node:assert/strict";
import { test } from "node:test";
import { summarize, type RecapDepartment, type RecapRow, type RecapShift } from "../attendance-recap/recap-data";
import { payrollFor, totals } from "./payroll-data";

const departments: RecapDepartment[] = Array.from({ length: 6 }, (_, index) => ({
  id: `department-${index}`, name: index < 2 ? "Service" : `Bagian ${index}`,
  unitId: `unit-${index % 2}`, unit: `Unit ${index % 2}`,
}));

function shift(id: string, department: RecapDepartment, overrides: Partial<RecapShift> = {}): RecapShift {
  return {
    id, department, sourceDepartment: department, start: null, end: null,
    corrected: false, needsCorrection: false, scans: [], ...overrides,
  };
}

test("payroll includes every actual department and matches recap totals", () => {
  const recap: RecapRow[] = departments.map((department, index) => ({
    employee: { id: `employee-${index}`, nip: `${index}`, name: `Karyawan ${index}`, department },
    shifts: { "2026-12-01": shift(`shift-${index}`, department, { needsCorrection: index % 2 === 0 }) },
  }));
  const rows = payrollFor(recap);
  assert.equal(rows.length, 6);
  assert.equal(new Set(rows.map((row) => row.departmentId)).size, 6);
  const total = totals(rows);
  assert.deepEqual({ shifts: total.shifts, corrections: total.corrections }, summarize(recap));
  for (const department of departments) {
    const members = rows.filter((row) => row.departmentId === department.id);
    assert.equal(members.length, 1);
    assert.equal(totals(members).shifts, 1);
    assert.equal(members[0].unitId, department.unitId);
  }
});

test("transferred shifts count once in the effective department, even with identical department names", () => {
  const [source, destination] = departments;
  const recap: RecapRow[] = [{
    employee: { id: "employee", nip: "123", name: "Karyawan", department: source },
    shifts: {
      "2026-12-01": shift("original", source),
      "2026-12-02": shift("transferred", destination, { sourceDepartment: source, needsCorrection: true }),
      "2026-12-03": shift("corrected", destination, { sourceDepartment: source, corrected: true }),
    },
  }];
  const rows = payrollFor(recap);
  assert.equal(rows.length, 2);
  assert.equal(new Set(rows.map((row) => row.id)).size, 2);
  assert.equal(new Set(rows.map((row) => row.employeeId)).size, 1);
  assert.equal(rows.find((row) => row.departmentId === source.id)?.shifts, 1);
  const transferred = rows.find((row) => row.departmentId === destination.id)!;
  assert.equal(transferred.shifts, 2);
  assert.equal(transferred.corrections, 1);
  assert.equal(transferred.unitId, destination.unitId);
  const total = totals(rows);
  assert.equal(total.shifts, 3);
  assert.equal(total.corrections, 1);
  assert.equal(total.grandTotal, rows.reduce((sum, row) => sum + row.grandTotal, 0));
});

test("payroll uses only supplied period data and has no sample fallback", () => {
  assert.deepEqual(payrollFor([]), []);
  const employee = { id: "employee", nip: "123", name: "Karyawan", department: departments[0] };
  assert.deepEqual(payrollFor([{ employee, shifts: {} }]), []);
  const november = payrollFor([{ employee, shifts: { "2026-11-01": shift("nov", departments[0]) } }]);
  const december = payrollFor([{ employee, shifts: { "2026-12-01": shift("dec", departments[2]) } }]);
  assert.equal(november[0].departmentId, departments[0].id);
  assert.equal(december[0].departmentId, departments[2].id);
  assert.equal(totals(december).shifts, 1);
  assert.equal(totals([]).grandTotal, 0);
});
