"use client";

import Link from "next/link";
import { CalendarCheck, CalendarDays, ChevronDown, ChevronRight, Download, Info, Search, TriangleAlert, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatPeriodRange } from "@/views/attendance-import/import-files";
import { AttendanceDetail } from "./attendance-detail";
import { datesFor, fullDate, loadRecap, monthFormat, saveRecapShift, summarize, type RecapChange, type RecapData, type RecapRow, type RecapShift } from "./recap-data";
import styles from "./attendance-recap.module.css";

function filterShifts(rows: RecapRow[], matches: (shift: RecapShift) => boolean) {
  return rows.map(({ employee, shifts }) => ({
    employee,
    shifts: Object.fromEntries(Object.entries(shifts).filter(([, shift]) => matches(shift))),
  })).filter(({ shifts }) => Object.keys(shifts).length > 0);
}

function ShiftTable({ rows, countedRows, dates, label, onSelect }: {
  rows: RecapRow[];
  countedRows: RecapRow[];
  dates: string[];
  label: string;
  onSelect: (row: RecapRow, date: string) => void;
}) {
  const countedByEmployee = new Map(countedRows.map((row) => [row.employee.id, row.shifts]));
  return (
    <>
      <div className={styles.tableScroll} role="region" aria-label={label} tabIndex={0}>
        <table className={styles.recapTable}>
          <thead>
            <tr>
              <th scope="col">No</th><th scope="col">NIP</th><th scope="col">Nama</th>
              {dates.map((date) => <th key={date} scope="col" aria-label={fullDate.format(new Date(date))}><span className={styles.dayHeading}>{Number(date.slice(-2))}<small>{monthFormat.format(new Date(date))}</small></span></th>)}
              <th scope="col">Total Shift</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const countedShifts = countedByEmployee.get(row.employee.id) ?? {};
              const count = Object.keys(countedShifts).length;
              return (
                <tr key={row.employee.id}>
                  <td>{index + 1}</td><td>{row.employee.nip}</td><th scope="row">{row.employee.name}</th>
                  {dates.map((date) => {
                    const shift = row.shifts[date];
                    const reference = Boolean(shift && !countedShifts[date]);
                    const isTransferred = shift && shift.department.id !== shift.sourceDepartment.id;
                    const placement = reference ? `Bekerja di ${shift?.department.name}`
                      : isTransferred ? `${shift.department.name} · Asal ${shift.sourceDepartment.name}` : shift?.department.name;
                    return (
                      <td key={date}>
                        {shift ? (
                          <button
                            type="button"
                            className={styles.shift}
                            data-tone={reference ? "violet" : shift.needsCorrection ? "amber" : "green"}
                            data-reference-correction={reference && shift.needsCorrection}
                            aria-haspopup="dialog"
                            title={placement}
                            aria-label={`${row.employee.name}, ${fullDate.format(new Date(date))}${reference ? `, ${placement}` : ""}${shift.needsCorrection ? ", perlu koreksi" : ""}`}
                            onClick={() => onSelect(row, date)}
                          >1</button>
                        ) : (
                          <button
                            type="button"
                            className={`${styles.shift} ${styles.noShift}`}
                            aria-haspopup="dialog"
                            title="Isi absensi"
                            aria-label={`Isi absensi ${row.employee.name}, ${fullDate.format(new Date(date))}`}
                            onClick={() => onSelect(row, date)}
                          >–</button>
                        )}
                      </td>
                    );
                  })}
                  <td><strong>{count}</strong></td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>Total Shift Per Hari</th>
              {dates.map((date) => <td key={date}>{countedRows.filter(({ shifts }) => shifts[date]).length}</td>)}
              <td>{summarize(countedRows).shifts}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={styles.legend}><Info size={16} aria-hidden="true" /><span><strong>1</strong> Satu shift kerja <span aria-hidden="true">·</span> <strong>–</strong> Tidak ada shift <span aria-hidden="true">·</span> <span className={styles.correctionDot} /> Perlu koreksi <span aria-hidden="true">·</span> <span className={styles.transferLegend}>1</span> Bekerja di departemen lain (total sesuai departemen aktual)</span></p>
    </>
  );
}

function sheetName(name: string, used: Set<string>) {
  const base = name.replace(/[\\/?*\[\]:]/g, " ").replace(/^'+|'+$/g, "").trim() || "Absensi";
  let label = base.slice(0, 31);
  let index = 2;
  while (used.has(label.toLowerCase())) {
    const suffix = ` (${index++})`;
    label = `${base.slice(0, 31 - suffix.length)}${suffix}`;
  }
  used.add(label.toLowerCase());
  return label;
}

export function AttendanceRecap() {
  const [data, setData] = useState<RecapData>();
  const [periodId, setPeriodId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [unit, setUnit] = useState("");
  const [department, setDepartment] = useState("");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"department" | "employee">("department");
  const [selection, setSelection] = useState<{ employeeId: string; date: string; departmentId: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadRecap(periodId, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setData(result);
        setLoadError("");
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Rekap absensi gagal dimuat.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [periodId, reload]);

  const period = data?.period;
  const dates = period ? datesFor(period) : [];
  const sourceRows = data?.rows ?? [];
  const departments = data?.departments ?? [];
  const units = [...new Map(departments.map((item) => [item.unitId, item.unit])).entries()];
  const search = query.trim().toLowerCase();
  const availableDepartments = departments.filter((item) => !unit || item.unitId === unit);
  const searchedRows = sourceRows.filter(({ employee }) =>
    employee.nip.toLowerCase().includes(search) || employee.name.toLowerCase().includes(search),
  );
  const matchesFilter = (item: RecapShift["department"]) => (!unit || item.unitId === unit) && (!department || item.id === department);
  const rows = filterShifts(searchedRows, (shift) => matchesFilter(shift.department));
  const visibleRows = filterShifts(searchedRows, (shift) => matchesFilter(shift.department) || matchesFilter(shift.sourceDepartment));
  const totals = summarize(rows);
  const groups = availableDepartments.filter((item) => !department || item.id === department).map((item) => {
    const groupRows = filterShifts(searchedRows, (shift) => shift.department.id === item.id || shift.sourceDepartment.id === item.id);
    const countedRows = filterShifts(groupRows, (shift) => shift.department.id === item.id).map((row) => ({
      ...row, employee: { ...row.employee, department: item },
    }));
    return {
      id: item.id,
      label: departments.some((other) => other.id !== item.id && other.name === item.name) ? `${item.name} — ${item.unit}` : item.name,
      rows: groupRows,
      countedRows,
    };
  }).filter((group) => group.rows.length);
  const selectedEmployee = selection && sourceRows.find(({ employee }) => employee.id === selection.employeeId);
  // A shift can be hidden by the department filter but still occupy this workday.
  const selectedShift = selection ? selectedEmployee?.shifts[selection.date] : undefined;

  useEffect(() => {
    if (selection && !dialog.current?.open) dialog.current?.showModal();
  }, [selection]);

  function changePeriod(id: string) {
    setPeriodId(id);
    setLoading(true);
    setLoadError("");
    setUnit("");
    setDepartment("");
  }

  function retry() {
    setLoading(true);
    setLoadError("");
    setReload((current) => current + 1);
  }

  async function saveShift(change: RecapChange) {
    if (!selection || !period) return;
    const { employeeId, date } = selection;
    let updated: RecapShift;
    if (selectedShift) {
      updated = await saveRecapShift({ id: selectedShift.id, change });
    } else {
      if (change.action !== "edit" || !change.departmentId || !change.correction) {
        throw new Error("Lengkapi departemen dan jam kerja.");
      }
      updated = await saveRecapShift({
        change: { employeeId, date, periodId: period.id, departmentId: change.departmentId, correction: change.correction },
      });
    }
    setData((current) => current?.period?.id === period.id ? ({
      ...current,
      rows: current.rows.map((row) => row.employee.id === employeeId && row.shifts[date]?.id === selectedShift?.id
        ? { ...row, shifts: { ...row.shifts, [date]: updated } }
        : row),
    }) : current);
  }

  async function exportExcel() {
    if (!period) return;
    setExporting(true);
    setExportError(false);
    try {
      const { utils, writeFile } = await import("xlsx");
      const workbook = utils.book_new();
      const employeeRows = rows.flatMap(({ employee }) => groups.flatMap((group) =>
        group.countedRows.filter((row) => row.employee.id === employee.id),
      ));
      const sheets = mode === "department" ? groups.filter((group) => group.countedRows.length).map(({ label, countedRows }) => ({ name: label, rows: countedRows })) : [{ name: "Per Karyawan", rows: employeeRows }];
      const used = new Set<string>();
      for (const sheet of sheets) {
        const records = sheet.rows.map(({ employee, shifts }) => [
          employee.nip, employee.name, employee.department.unit, employee.department.name,
          ...dates.map((date) => shifts[date] ? 1 : 0),
          Object.keys(shifts).length,
          Object.values(shifts).filter((shift) => shift.needsCorrection).length,
        ]);
        const values = utils.aoa_to_sheet([
          ["NIP", "Nama", "Unit Kerja", "Bagian", ...dates, "Total Shift", "Perlu Koreksi"],
          ...records,
          ["", "Total Shift Per Hari", "", "", ...dates.map((date) => sheet.rows.filter(({ shifts }) => shifts[date]).length), summarize(sheet.rows).shifts, summarize(sheet.rows).corrections],
        ]);
        values["!cols"] = [{ wch: 10 }, { wch: 24 }, { wch: 20 }, { wch: 25 }, ...dates.map(() => ({ wch: 13 })), { wch: 13 }, { wch: 15 }];
        utils.book_append_sheet(workbook, values, sheetName(sheet.name, used));
      }
      writeFile(workbook, `rekap-absensi-${period.startDate}-${period.endDate}.xlsx`);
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
            <p>Ringkasan kehadiran karyawan berdasarkan hasil scan Face ID per periode.</p>
          </div>
          <button type="button" className={styles.primary} onClick={exportExcel} disabled={loading || Boolean(loadError) || exporting || rows.length === 0}>
            <Download size={19} aria-hidden="true" /> {exporting ? "Menyiapkan Excel…" : "Export Excel"}
          </button>
        </div>
        {exportError && <p className={styles.error} role="alert">File Excel belum bisa diunduh. Silakan coba lagi.</p>}
      </header>

      <div className={styles.filters}>
        <label>Periode<span className={styles.inputWrap}><CalendarDays aria-hidden="true" /><select aria-label="Periode" value={periodId || period?.id || ""} disabled={loading || !data?.periods.length} onChange={(event) => changePeriod(event.target.value)}>{!data?.periods.length && <option value="">Belum ada periode</option>}{data?.periods.map((item) => <option key={item.id} value={item.id}>{item.name} ({formatPeriodRange(item)})</option>)}</select><ChevronDown aria-hidden="true" /></span></label>
        <label>Unit Kerja<span className={styles.inputWrap}><select aria-label="Unit Kerja" value={unit} onChange={(event) => { setUnit(event.target.value); setDepartment(""); }}><option value="">Semua Unit Kerja</option>{units.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select><ChevronDown aria-hidden="true" /></span></label>
        <label>Departemen<span className={styles.inputWrap}><select aria-label="Departemen" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">Semua Departemen</option>{availableDepartments.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select><ChevronDown aria-hidden="true" /></span></label>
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
            <dd>{loading || loadError ? "—" : value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.tabs} role="group" aria-label="Tampilan rekap">
        <button type="button" aria-pressed={mode === "department"} onClick={() => setMode("department")}>Rekap Per Bagian</button>
        <button type="button" aria-pressed={mode === "employee"} onClick={() => setMode("employee")}>Rekap Per Karyawan</button>
      </div>

      {loading ? (
        <div className={styles.empty} role="status"><CalendarDays aria-hidden="true" /><strong>Memuat rekap absensi…</strong></div>
      ) : loadError ? (
        <div className={styles.empty} role="alert"><TriangleAlert aria-hidden="true" /><strong>{loadError}</strong><button type="button" className={styles.secondary} onClick={retry}>Coba lagi</button></div>
      ) : !period ? (
        <div className={styles.empty}><CalendarDays aria-hidden="true" /><strong>Belum ada periode absensi</strong><p>Import data Face ID untuk memulai rekap.</p><Link className={styles.secondary} href="/attendance-management/import-face-id">Import Data Face ID</Link></div>
      ) : visibleRows.length === 0 ? (
        <div className={styles.empty}><Search aria-hidden="true" /><strong>Tidak ada data yang cocok</strong><p>Ubah filter atau kata kunci pencarian.</p></div>
      ) : mode === "department" ? (
        <div className={styles.groups}>
          {groups.map((group, index) => (
            <details className={styles.group} key={group.id} open={index === 0}>
              <summary>
                <span><ChevronRight aria-hidden="true" />{group.label}</span>
                <span>{group.rows.length} karyawan <span aria-hidden="true">·</span> {summarize(group.countedRows).shifts} shift</span>
              </summary>
              <ShiftTable rows={group.rows} countedRows={group.countedRows} dates={dates} label={group.label} onSelect={(row, date) => setSelection({ employeeId: row.employee.id, date, departmentId: group.id })} />
            </details>
          ))}
        </div>
      ) : (
        <div className={styles.group}><ShiftTable rows={visibleRows} countedRows={rows} dates={dates} label="Rekap per karyawan" onSelect={(row, date) => setSelection({ employeeId: row.employee.id, date, departmentId: department || row.employee.department.id })} /></div>
      )}

      <dialog ref={dialog} className={styles.drawer} aria-labelledby="attendance-detail-title" onClose={() => setSelection(null)}>
        {selection && selectedEmployee && (
          <AttendanceDetail key={selectedShift?.id ?? selection.date} employee={selectedEmployee.employee} date={selection.date} shift={selectedShift} defaultDepartmentId={selection.departmentId} departments={departments} onClose={() => dialog.current?.close()} onSave={saveShift} />
        )}
      </dialog>
    </div>
  );
}
