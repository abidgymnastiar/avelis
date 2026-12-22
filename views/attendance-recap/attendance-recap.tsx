"use client";

import Link from "next/link";
import { CalendarCheck, CalendarDays, ChevronDown, ChevronRight, Download, Info, Search, TriangleAlert, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AttendanceDetail } from "./attendance-detail";
import {
  datesFor, departments, fullDate, periods, rowsFor, shiftKey, summarize,
  type Department, type EmployeeRow, type Selection, type Shift,
} from "./recap-data";
import styles from "./attendance-recap.module.css";

const units = [...new Set(departments.map(({ unit }) => unit))];

function ShiftTable({
  rows, dates, label, onSelect,
}: {
  rows: EmployeeRow[];
  dates: string[];
  label: string;
  onSelect: (row: EmployeeRow, date: string) => void;
}) {
  return (
    <>
      <div className={styles.tableScroll} role="region" aria-label={label} tabIndex={0}>
        <table className={styles.recapTable}>
          <thead>
            <tr>
              <th scope="col">No</th><th scope="col">NIP</th><th scope="col">Nama</th>
              {dates.map((date) => <th key={date} scope="col" aria-label={fullDate.format(new Date(date))}>{Number(date.slice(-2))}</th>)}
              <th scope="col">Total Shift</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.employee.nip}>
                <td>{index + 1}</td><td>{row.employee.nip}</td><th scope="row">{row.employee.name}</th>
                {dates.map((date) => {
                  const shift = row.shifts[date];
                  return (
                    <td key={date}>
                      {shift ? (
                        <button
                          type="button"
                          className={styles.shift}
                          data-tone={shift.end ? "green" : "amber"}
                          aria-haspopup="dialog"
                          title={shift.department.name}
                          aria-label={`${row.employee.name}, ${fullDate.format(new Date(date))}${shift.end ? "" : ", perlu koreksi"}`}
                          onClick={() => onSelect(row, date)}
                        >1</button>
                      ) : <span className={styles.noShift}>–</span>}
                    </td>
                  );
                })}
                <td><strong>{Object.keys(row.shifts).length}</strong></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>Total Shift Per Hari</th>
              {dates.map((date) => <td key={date}>{rows.filter(({ shifts }) => shifts[date]).length}</td>)}
              <td>{summarize(rows).shifts}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={styles.legend}><Info size={16} aria-hidden="true" /><span><strong>1</strong> Satu shift kerja <span aria-hidden="true">·</span> <strong>–</strong> Tidak ada shift <span aria-hidden="true">·</span> <span className={styles.correctionDot} /> Perlu koreksi</span></p>
    </>
  );
}

export function AttendanceRecap() {
  const [periodIndex, setPeriodIndex] = useState(0);
  const [unit, setUnit] = useState("");
  const [department, setDepartment] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"department" | "employee">("department");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [corrections, setCorrections] = useState<Record<string, Shift>>({});
  const [departmentChanges, setDepartmentChanges] = useState<Record<string, Department>>({});
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const period = periods[periodIndex];
  const dates = datesFor(period);
  const sourceRows = rowsFor(period, dates);
  const search = query.trim().toLowerCase();
  const availableDepartments = departments.filter((item) => !unit || item.unit === unit);
  const rows = sourceRows.filter(({ employee }) =>
    employee.nip.includes(search) || employee.name.toLowerCase().includes(search),
  ).map(({ employee, shifts }) => {
    const dailyShifts = Object.entries(shifts).map(([date, shift]) => {
      const key = shiftKey(employee, date);
      return [date, {
        ...shift,
        ...corrections[key],
        department: departmentChanges[key] ?? shift.department,
      }] as const;
    }).filter(([, shift]) =>
      (!unit || shift.department.unit === unit) &&
      (!department || shift.department.name === department),
    );
    return { employee, shifts: Object.fromEntries(dailyShifts) };
  }).filter(({ shifts }) => Object.keys(shifts).length > 0);
  const totals = summarize(rows);
  const groups = availableDepartments.map((item) => ({
    name: item.name,
    rows: rows.map(({ employee, shifts }) => ({
      employee: { ...employee, department: item },
      shifts: Object.fromEntries(Object.entries(shifts).filter(([, shift]) => shift.department.name === item.name)),
    })).filter(({ shifts }) => Object.keys(shifts).length > 0),
  })).filter((group) => group.rows.length);
  const selectedKey = selection && shiftKey(selection.employee, selection.date);
  const selectedCorrection = selectedKey ? corrections[selectedKey] : undefined;

  useEffect(() => {
    if (selection && !dialog.current?.open) dialog.current?.showModal();
  }, [selection]);

  function openDetail(row: EmployeeRow, date: string) {
    const source = sourceRows.find(({ employee }) => employee.nip === row.employee.nip);
    const scan = source?.shifts[date];
    if (source && scan) setSelection({ employee: source.employee, date, scan });
  }

  async function exportExcel() {
    setExporting(true);
    setExportError(false);
    try {
      const { utils, writeFile } = await import("xlsx");
      const workbook = utils.book_new();
      const employeeRows = rows.flatMap(({ employee }) => groups.flatMap((group) =>
        group.rows.filter((row) => row.employee.nip === employee.nip),
      ));
      const sheets = mode === "department" ? groups : [{ name: "Per Karyawan", rows: employeeRows }];
      for (const sheet of sheets) {
        const records = sheet.rows.map(({ employee, shifts }) => [
          employee.nip, employee.name, employee.department.unit, employee.department.name,
          ...dates.map((date) => shifts[date] ? 1 : 0),
          Object.keys(shifts).length,
          Object.values(shifts).filter((shift) => !shift.end).length,
        ]);
        const data = utils.aoa_to_sheet([
          ["NIP", "Nama", "Unit Kerja", "Bagian", ...dates, "Total Shift", "Perlu Koreksi"],
          ...records,
          ["", "Total Shift Per Hari", "", "", ...dates.map((date) => sheet.rows.filter(({ shifts }) => shifts[date]).length), summarize(sheet.rows).shifts, summarize(sheet.rows).corrections],
        ]);
        data["!cols"] = [{ wch: 10 }, { wch: 24 }, { wch: 20 }, { wch: 25 }, ...dates.map(() => ({ wch: 13 })), { wch: 13 }, { wch: 15 }];
        utils.book_append_sheet(workbook, data, sheet.name);
      }
      writeFile(workbook, `rekap-absensi-${period.id}.xlsx`);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/dashboard">Dashboard</Link><ChevronRight aria-hidden="true" />
          <span>Manajemen Absensi</span><ChevronRight aria-hidden="true" />
          <span aria-current="page">Rekap Absensi</span>
        </nav>
        <div className={styles.heading}>
          <div>
            <h1>Rekap Absensi</h1>
            <p>Ringkasan kehadiran karyawan berdasarkan simulasi hasil scan Face ID.</p>
          </div>
          <button type="button" className={styles.primary} onClick={exportExcel} disabled={exporting || rows.length === 0}>
            <Download size={19} aria-hidden="true" /> {exporting ? "Menyiapkan Excel…" : "Export Excel"}
          </button>
        </div>
        {exportError && <p className={styles.error} role="alert">File Excel belum bisa diunduh. Silakan coba lagi.</p>}
      </header>

      <div className={styles.filters}>
        <label>Periode<span className={styles.inputWrap}><CalendarDays aria-hidden="true" /><select value={periodIndex} onChange={(event) => setPeriodIndex(Number(event.target.value))}>{periods.map((item, index) => <option key={item.id} value={index}>{item.label}</option>)}</select><ChevronDown aria-hidden="true" /></span></label>
        <label>Unit Kerja<span className={styles.inputWrap}><select value={unit} onChange={(event) => { setUnit(event.target.value); setDepartment(""); }}><option value="">Semua Unit Kerja</option>{units.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown aria-hidden="true" /></span></label>
        <label>Departemen<span className={styles.inputWrap}><select value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">Semua Departemen</option>{availableDepartments.map(({ name }) => <option key={name}>{name}</option>)}</select><ChevronDown aria-hidden="true" /></span></label>
        <label>Pencarian<span className={styles.inputWrap}><Search aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari NIP atau nama karyawan" /></span></label>
      </div>

      <dl className={styles.summary} aria-label="Ringkasan rekap">
        {[
          { label: "Total Karyawan", value: rows.length, icon: Users, tone: "blue" },
          { label: "Total Shift", value: totals.shifts, icon: CalendarCheck, tone: "green" },
          { label: "Perlu Koreksi", value: totals.corrections, icon: TriangleAlert, tone: "amber" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={styles.summaryCard} data-tone={tone}>
            <dt><span className={styles.summaryIcon}><Icon aria-hidden="true" /></span>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.tabs} role="group" aria-label="Tampilan rekap">
        <button type="button" aria-pressed={mode === "department"} onClick={() => setMode("department")}>Rekap Per Bagian</button>
        <button type="button" aria-pressed={mode === "employee"} onClick={() => setMode("employee")}>Rekap Per Karyawan</button>
      </div>

      {rows.length === 0 ? (
        <div className={styles.empty}><Search aria-hidden="true" /><strong>Tidak ada data yang cocok</strong><p>Ubah filter atau kata kunci pencarian.</p></div>
      ) : mode === "department" ? (
        <div className={styles.groups}>
          {groups.map((group, index) => (
            <details className={styles.group} key={group.name} open={index === 0}>
              <summary>
                <span><ChevronRight aria-hidden="true" />{group.name}</span>
                <span>{group.rows.length} karyawan <span aria-hidden="true">·</span> {summarize(group.rows).shifts} shift</span>
              </summary>
              <ShiftTable rows={group.rows} dates={dates} label={group.name} onSelect={openDetail} />
            </details>
          ))}
        </div>
      ) : (
        <div className={styles.group}><ShiftTable rows={rows} dates={dates} label="Rekap per karyawan" onSelect={openDetail} /></div>
      )}

      <dialog ref={dialog} className={styles.drawer} aria-labelledby="attendance-detail-title" onClose={() => setSelection(null)}>
        {selection && (
          <AttendanceDetail
            key={selectedKey}
            selection={selection}
            shift={selectedCorrection ?? selection.scan}
            corrected={Boolean(selectedCorrection)}
            department={departmentChanges[shiftKey(selection.employee, selection.date)] ?? selection.employee.department}
            onChangeDepartment={(department) => setDepartmentChanges((current) => ({ ...current, [shiftKey(selection.employee, selection.date)]: department }))}
            onClose={() => dialog.current?.close()}
            onCorrect={(shift) => setCorrections((current) => ({ ...current, [shiftKey(selection.employee, selection.date)]: shift }))}
          />
        )}
      </dialog>
    </div>
  );
}
