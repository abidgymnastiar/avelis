"use client";

import { ChevronRight, CircleCheck, Clock, Eye, Plus, SquarePen, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { departments } from "../attendance-recap/recap-data";
import shared from "../attendance-recap/attendance-recap.module.css";
import { CorrectionDrawer } from "./correction-drawer";
import { formatWorkDate, sampleCorrections, statusLabels, type Correction, type CorrectionInput, type Status } from "./correction-data";
import styles from "./attendance-correction.module.css";

const statuses = [
  { id: "needed", icon: TriangleAlert, tone: "amber" },
  { id: "pending", icon: Clock, tone: "blue" },
  { id: "completed", icon: CircleCheck, tone: "green" },
] as const;
const unitOptions = [...new Set(departments.map(({ unit }) => unit))].map((unit) => ({ value: unit, label: unit }));
const departmentOptions = departments.map(({ name }) => ({ value: name, label: name }));
const statusFilters = statuses.map(({ id }) => ({ value: id, label: statusLabels[id] }));

function StatusBadge({ status }: { status: Status }) {
  const { icon: Icon, tone } = statuses.find(({ id }) => id === status)!;
  return <span className={`${shared.badge} ${styles.status}`} data-tone={tone}><Icon size={14} aria-hidden="true" />{statusLabels[status]}</span>;
}

const columns: DataTableColumn<Correction>[] = [
  { id: "number", header: "No", cell: (_, index) => index + 1 },
  { id: "name", header: "Nama", rowHeader: true, cell: ({ employee }) => employee.name },
  { id: "date", header: "Tanggal", cell: ({ date }) => <time dateTime={date}>{formatWorkDate(date)}</time> },
  {
    id: "reason",
    header: "Permasalahan",
    cell: ({ reason, status }) => (
      <span className={styles.reason} data-alert={status === "needed"}>
        {status === "needed" && <TriangleAlert size={16} aria-hidden="true" />}
        {reason}
      </span>
    ),
  },
  { id: "status", header: "Status", cell: ({ status }) => <StatusBadge status={status} /> },
];

export function AttendanceCorrection() {
  const [records, setRecords] = useState(sampleCorrections);
  const [tab, setTab] = useState<"queue" | "history">("queue");
  const [selection, setSelection] = useState<Correction | "new" | null>(null);
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const nextId = useRef(sampleCorrections.length + 1);

  const rows = records.filter(({ status }) => tab === "queue" ? status === "needed" : status !== "needed");

  useEffect(() => {
    if (selection && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selection]);

  function openDrawer(record: Correction | "new") {
    setMessage("");
    setSelection(record);
  }

  function closeDrawer() {
    dialog.current?.close();
  }

  function saveCorrection(values: CorrectionInput) {
    const existing = selection && selection !== "new" ? selection : undefined;
    if (records.some((record) => record.id !== existing?.id && record.employee.nip === values.employee.nip && record.date === values.date)) {
      return "Koreksi untuk karyawan dan tanggal tersebut sudah ada.";
    }

    const { start, end, ...details } = values;
    const update: Correction = {
      ...details,
      id: existing?.id ?? nextId.current++,
      original: existing?.original ?? { start: "", end: "" },
      proposal: { start, end },
      status: "pending",
      audit: [...(existing?.audit ?? []), { action: "Koreksi disimpan", at: new Date().toISOString() }],
    };

    setRecords((current) => existing ? current.map((row) => row.id === existing.id ? update : row) : [update, ...current]);
    closeDrawer();
    setTab("history");
    setMessage(`Koreksi untuk ${values.employee.name} disimpan dan menunggu validasi.`);
  }

  function validateCorrection(record: Correction) {
    const at = new Date().toISOString();
    setRecords((current) => current.map((row) => row.id === record.id && row.status === "pending" ? {
      ...row,
      status: "completed",
      audit: [...row.audit, { action: "Koreksi divalidasi", at }],
    } : row));
    closeDrawer();
    setMessage(`Koreksi untuk ${record.employee.name} selesai divalidasi.`);
  }

  const filters = [
    { id: "unit", label: "Unit Kerja", options: unitOptions, getValue: (row: Correction) => row.employee.department.unit },
    { id: "department", label: "Departemen", options: departmentOptions, getValue: (row: Correction) => row.employee.department.name },
    {
      id: "status",
      label: "Status",
      options: statusFilters.filter(({ value }) => (value === "needed") === (tab === "queue")),
      getValue: (row: Correction) => row.status,
    },
  ];

  return (
    <div className={shared.page}>
      <header>
        <nav className={shared.breadcrumb} aria-label="Breadcrumb">
          <Link href="/dashboard">Dashboard</Link><ChevronRight aria-hidden="true" />
          <span>Manajemen Absensi</span><ChevronRight aria-hidden="true" />
          <span aria-current="page">Koreksi Absensi</span>
        </nav>
        <div className={shared.heading}>
          <div>
            <h1>Koreksi Absensi</h1>
            <p>Kelola dan validasi data absensi yang memerlukan perbaikan.</p>
          </div>
        </div>
      </header>

      <dl className={shared.summary} aria-label="Ringkasan koreksi">
        {statuses.map(({ id, icon: Icon, tone }) => (
          <div key={id} className={shared.summaryCard} data-tone={tone}>
            <dt><span className={shared.summaryIcon}><Icon aria-hidden="true" /></span>{statusLabels[id]}</dt>
            <dd>{records.filter(({ status }) => status === id).length}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.panel}>
        {message && <p className={styles.feedback} role="status">{message}</p>}
        <DataTable
          key={tab}
          label="Daftar koreksi absensi"
          rows={rows}
          columns={columns}
          getRowId={(record) => String(record.id)}
          headerAction={(
            <div className={styles.tableHeading}>
              <div className={shared.tabs} role="group" aria-label="Tampilan koreksi">
                <button type="button" aria-pressed={tab === "queue"} onClick={() => setTab("queue")}>Perlu Koreksi</button>
                <button type="button" aria-pressed={tab === "history"} onClick={() => setTab("history")}>Riwayat Koreksi</button>
              </div>
              <button type="button" className={shared.primary} aria-haspopup="dialog" onClick={() => openDrawer("new")}>
                <Plus size={19} aria-hidden="true" /> Tambah Koreksi
              </button>
            </div>
          )}
          search={{ placeholder: "Cari nama atau NIP karyawan", getText: ({ employee }) => `${employee.name} ${employee.nip}` }}
          filters={filters}
          rowAction={(record) => (
            <button
              type="button"
              className={`${shared.secondary} ${styles.rowAction}`}
              onClick={() => openDrawer(record)}
              aria-haspopup="dialog"
              aria-label={`${record.status === "needed" ? "Koreksi" : "Lihat koreksi"} ${record.employee.name}`}
            >
              {record.status === "needed" ? <><SquarePen size={15} aria-hidden="true" /> Koreksi</> : <><Eye size={15} aria-hidden="true" /> Lihat</>}
            </button>
          )}
          pageSize={3}
          emptyMessage={tab === "queue" ? "Tidak ada absensi yang perlu dikoreksi." : "Belum ada riwayat koreksi."}
        />
      </div>

      <dialog ref={dialog} className={shared.drawer} aria-labelledby="correction-drawer-title" onClose={() => setSelection(null)}>
        {selection && (
          <CorrectionDrawer
            record={selection === "new" ? null : selection}
            onClose={closeDrawer}
            onSave={saveCorrection}
            onValidate={validateCorrection}
          />
        )}
      </dialog>
    </div>
  );
}
