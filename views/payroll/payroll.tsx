"use client";

import {
  ArrowRight, CalendarCheck, CalendarDays, ChevronDown, ChevronRight, Download,
  Eye, Layers, Search, TriangleAlert, Users, Wallet, X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import shared from "../attendance-recap/attendance-recap.module.css";
import { number, payrollColumns, payrollFor, rupiah, totals, type PayrollRow } from "./payroll-data";
import styles from "./payroll.module.css";
import { loadRecap, type RecapData } from "../attendance-recap/recap-data";
import { formatPeriodRange } from "../attendance-import/import-files";

type PayrollGroup = {
  id?: string;
  name: string;
  rows: PayrollRow[];
  total: ReturnType<typeof totals>;
};

function PayrollTable({ group, grouped, onView }: {
  group: PayrollGroup;
  grouped: boolean;
  onView: (row: PayrollRow) => void;
}) {
  return (
    <div className={styles.scroll} role="region" aria-label={group.name} tabIndex={0}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">No</th><th scope="col">NIP</th><th scope="col">Nama Karyawan</th>
            {!grouped && <th scope="col">Departemen</th>}
            <th scope="col">Jabatan</th><th scope="col" className={styles.amount}>Total Shift</th>
            {payrollColumns.map(({ key, label }) => (
              <th key={key} scope="col" className={styles.amount}>{label}</th>
            ))}
            <th scope="col">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {group.rows.map((row, index) => (
            <tr key={row.id}>
              <td>{index + 1}</td><td>{row.nip}</td><th scope="row">{row.name}</th>
              {!grouped && <td>{row.department} · {row.unit}</td>}
              <td>{row.role}</td><td className={styles.amount}>{number(row.shifts)}</td>
              {payrollColumns.map(({ key }) => (
                <td key={key} className={styles.amount}>
                  {key === "grandTotal" ? <strong>{rupiah(row[key])}</strong> : rupiah(row[key])}
                </td>
              ))}
              <td>
                <button className={styles.view} type="button" aria-haspopup="dialog" aria-label={`Detail gaji ${row.name}`} onClick={() => onView(row)}>
                  <Eye size={17} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={grouped ? 4 : 5}>{grouped ? "Subtotal Departemen" : "Total"}</th>
            <td className={styles.amount}>{number(group.total.shifts)}</td>
            {payrollColumns.map(({ key }) => (
              <td key={key} className={styles.amount}>{key !== "rate" && rupiah(group.total[key])}</td>
            ))}
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function Payroll() {
  const [data, setData] = useState<RecapData>();
  const [periodId, setPeriodId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [unit, setUnit] = useState("");
  const [department, setDepartment] = useState("");
  const [search, setSearch] = useState("");
  const [grouped, setGrouped] = useState(true);
  const [selected, setSelected] = useState<PayrollRow>();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    loadRecap(periodId, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setData(result);
        setLoadError("");
      }
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Data penggajian gagal dimuat.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [periodId, reload]);

  const period = data?.period;
  const periodLabel = period ? `${period.name} (${formatPeriodRange(period)})` : "";
  const departments = data?.departments ?? [];
  const units = [...new Map(departments.map((item) => [item.unitId, item.unit])).entries()];
  const available = departments.filter((item) => !unit || unit === item.unitId);
  const query = search.trim().toLowerCase();
  const rows = payrollFor(loading || loadError ? [] : data?.rows ?? []).filter((row) =>
    (!unit || unit === row.unitId) && (!department || department === row.departmentId)
    && (row.name.toLowerCase().includes(query) || row.nip.toLowerCase().includes(query)),
  );
  const total = totals(rows);
  const groups = available.map((item) => {
    const members = rows.filter((row) => row.departmentId === item.id);
    const name = departments.some((other) => other.id !== item.id && other.name === item.name)
      ? `${item.name} — ${item.unit}` : item.name;
    return { id: item.id, name, rows: members, total: totals(members) };
  }).filter((group) => group.rows.length);
  const employees = { name: "Penggajian per karyawan", rows, total };

  function changePeriod(id: string) {
    setPeriodId(id);
    setLoading(true);
    setLoadError("");
    setUnit("");
    setDepartment("");
    setSelected(undefined);
    drawer.current?.close();
  }

  function retry() {
    setLoading(true);
    setLoadError("");
    setReload((current) => current + 1);
  }

  function viewDetails(row: PayrollRow) {
    setSelected(row);
    drawer.current?.showModal();
  }

  async function exportExcel() {
    if (!period || loading || loadError || !rows.length) return;
    setExporting(true);
    setExportError(false);
    try {
      const { utils, writeFile } = await import("xlsx");
      const workbook = utils.book_new();
      const sheet = utils.aoa_to_sheet([
        ["Simulasi Penggajian", periodLabel],
        ["NIP", "Nama Karyawan", "Unit Kerja", "Departemen", "Jabatan", "Total Shift",
          ...payrollColumns.map(({ label }) => label), "Perlu Koreksi"],
        ...rows.map((row) => [row.nip, row.name, row.unit, row.department, row.role, row.shifts,
          ...payrollColumns.map(({ key }) => row[key]), row.corrections]),
        ["Total", "", "", "", "", total.shifts,
          ...payrollColumns.map(({ key }) => key === "rate" ? null : total[key]), total.corrections],
      ]);
      sheet["!cols"] = [10, 28, 23, 28, 14, 13, ...payrollColumns.map(({ label }) => Math.max(19, label.length + 3)), 17]
        .map((wch) => ({ wch }));
      for (let row = 2; row < rows.length + 3; row++) {
        payrollColumns.forEach((_, index) => {
          const cell = sheet[utils.encode_cell({ r: row, c: 6 + index })];
          if (cell) cell.z = '"Rp"#,##0';
        });
      }
      utils.book_append_sheet(workbook, sheet, "Penggajian");
      writeFile(workbook, `simulasi-penggajian-${period.startDate}-${period.endDate}.xlsx`);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={`${shared.page} ${styles.page}`}>
      <header>
        <div className={shared.heading}>
          <div>
            <h1>Penggajian</h1>
            <p>Jumlah shift mengikuti rekap absensi pada periode yang dipilih. Nominal gaji masih menggunakan tarif simulasi. <span className={styles.demo}>Simulasi</span></p>
          </div>
          <button className={shared.primary} type="button" onClick={exportExcel} disabled={loading || Boolean(loadError) || exporting || !rows.length}>
            <Download size={19} aria-hidden="true" />{exporting ? "Menyiapkan Excel…" : "Export Excel"}
          </button>
        </div>
        {exportError && <p className={shared.error} role="alert">File Excel gagal diunduh. Silakan coba lagi.</p>}
      </header>

      <div className={`${shared.filters} ${styles.filters}`}>
        <label>Periode Penggajian
          <span className={shared.inputWrap}>
            <CalendarDays aria-hidden="true" />
            <select aria-label="Periode Penggajian" value={periodId || period?.id || ""} disabled={loading || !data?.periods.length} onChange={(event) => changePeriod(event.target.value)}>
              {!data?.periods.length && <option value="">Belum ada periode</option>}
              {data?.periods.map((item) => <option key={item.id} value={item.id}>{item.name} ({formatPeriodRange(item)})</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        </label>
        <label>Unit Kerja
          <span className={shared.inputWrap}>
            <select aria-label="Unit Kerja" value={unit} onChange={(event) => { setUnit(event.target.value); setDepartment(""); }}>
              <option value="">Semua Unit Kerja</option>
              {units.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        </label>
        <label>Departemen
          <span className={shared.inputWrap}>
            <select aria-label="Departemen" value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="">Semua Departemen</option>
              {available.map(({ id, name, unit: unitName }) => <option key={id} value={id}>{name}{!unit ? ` — ${unitName}` : ""}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        </label>
        <label>Pencarian
          <span className={shared.inputWrap}>
            <Search aria-hidden="true" />
            <input type="search" placeholder="Cari NIP atau nama karyawan" value={search} onChange={(event) => setSearch(event.target.value)} />
          </span>
        </label>
      </div>

      <dl className={styles.stats} aria-label="Ringkasan penggajian">
        {[
          { label: "Total Karyawan", value: number(new Set(rows.map((row) => row.employeeId)).size), icon: Users, tone: "blue" },
          { label: "Total Shift", value: number(total.shifts), icon: CalendarCheck, tone: "green" },
          { label: "Estimasi Total Gaji", value: rupiah(total.salary), icon: Wallet, tone: "indigo" },
          { label: "Absensi Perlu Koreksi", value: number(total.corrections), icon: TriangleAlert, tone: "amber" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={`${shared.summaryCard} ${styles.stat}`} data-tone={tone}>
            <dt><span className={shared.summaryIcon}><Icon aria-hidden="true" /></span>{label}</dt>
            <dd>{loading || loadError ? "—" : value}</dd>
          </div>
        ))}
      </dl>

      {total.corrections > 0 && (
        <section className={styles.notice} aria-label="Validasi data penggajian">
          <span className={styles.warning}><TriangleAlert aria-hidden="true" /></span>
          <div>
            <h2>Validasi Data Penggajian</h2>
            <p>Ada {number(total.corrections)} catatan absensi yang perlu dikoreksi. Periksa sebelum menyelesaikan penggajian.</p>
          </div>
          <Link className={shared.secondary} href="/attendance-management/attendance-correction">
            Lihat Koreksi Absensi <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
      )}

      <div className={styles.modes} role="group" aria-label="Tampilan penggajian">
        <button type="button" aria-pressed={grouped} onClick={() => setGrouped(true)}><Layers size={19} aria-hidden="true" />Penggajian Per Departemen</button>
        <button type="button" aria-pressed={!grouped} onClick={() => setGrouped(false)}><Users size={19} aria-hidden="true" />Penggajian Per Karyawan</button>
      </div>

      {loading ? (
        <div className={shared.empty} role="status"><CalendarDays aria-hidden="true" /><strong>Memuat data penggajian…</strong></div>
      ) : loadError ? (
        <div className={shared.empty} role="alert"><TriangleAlert aria-hidden="true" /><strong>{loadError}</strong><button type="button" className={shared.secondary} onClick={retry}>Coba lagi</button></div>
      ) : !period ? (
        <div className={shared.empty}><CalendarDays aria-hidden="true" /><strong>Belum ada periode absensi</strong><p>Import data Face ID untuk menampilkan penggajian.</p><Link className={shared.secondary} href="/attendance-management/import-face-id">Import Data Face ID</Link></div>
      ) : !rows.length ? (
        <div className={shared.empty}><Search aria-hidden="true" /><strong>Tidak ada karyawan yang cocok</strong><p>Ubah filter atau kata kunci pencarian.</p></div>
      ) : grouped ? (
        <div className={styles.groups}>
          {groups.map((group, index) => (
            <details key={group.id} className={`${shared.group} ${styles.group}`} open={index === 0}>
              <summary>
                <span>
                  <ChevronRight aria-hidden="true" />
                  <span>{group.name}<small>{group.rows.length} karyawan · {number(group.total.shifts)} shift</small></span>
                </span>
                <span>Subtotal Penggajian <strong>{rupiah(group.total.grandTotal)}</strong></span>
              </summary>
              <PayrollTable group={group} grouped onView={viewDetails} />
            </details>
          ))}
        </div>
      ) : (
        <div className={`${shared.group} ${styles.employees}`}><PayrollTable group={employees} grouped={false} onView={viewDetails} /></div>
      )}

      {!loading && !loadError && rows.length > 0 && <footer className={styles.footer}>
        <span className={shared.summaryIcon}><Wallet aria-hidden="true" /></span>
        <div>Estimasi Total Penggajian<strong>{rupiah(total.grandTotal)}</strong></div>
        <Link className={shared.primary} href="/payroll-management/proses-penggajian">
          Lanjut Proses Penggajian <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </footer>}

      <dialog ref={drawer} className={shared.drawer} aria-labelledby="payroll-detail" onClose={() => setSelected(undefined)}>
        <header className={shared.drawerHeading}>
          <div><h2 id="payroll-detail">Detail Penggajian</h2><p>{periodLabel} · Simulasi</p></div>
          <button className={shared.iconButton} type="button" aria-label="Tutup detail" onClick={() => drawer.current?.close()}><X /></button>
        </header>
        {selected && (
          <div className={shared.drawerBody}>
            <section className={shared.correction}>
              <h3>{selected.name}</h3>
              <p>NIP {selected.nip} · {selected.role}</p>
              <p>{selected.department} · {selected.unit}</p>
            </section>
            <dl className={styles.breakdown}>
              <div><dt>Absensi Perlu Koreksi</dt><dd>{selected.corrections}</dd></div>
              <div><dt>Total Shift</dt><dd>{selected.shifts}</dd></div>
              {payrollColumns.map(({ key, label }) => (
                <div key={key}><dt>{label}</dt><dd>{rupiah(selected[key])}</dd></div>
              ))}
            </dl>
          </div>
        )}
      </dialog>
    </div>
  );
}
