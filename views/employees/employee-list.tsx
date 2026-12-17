"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Ellipsis, Plus, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { employeeId, employeeStatuses, employeeUnits, sampleEmployees, type Employee } from "./employee-data";
import styles from "./employee-list.module.css";

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const units = employeeUnits.map((unit) => ({ value: unit, label: unit }));

const employeeColumns: DataTableColumn<Employee>[] = [
  {
    id: "name",
    header: "Karyawan",
    rowHeader: true,
    cell: (row) => (
      <div className={styles.person}>
        <span className={styles.personName}>{row.name}</span>
        <span className={styles.personRole}>{row.role}</span>
      </div>
    ),
  },
  { id: "unit", header: "Unit Kerja", cell: (row) => row.unit },
  { id: "email", header: "Email", cell: (row) => row.email },
  { id: "phone", header: "No. Telepon", cell: (row) => row.phone || "—" },
  { id: "joined", header: "Tanggal Masuk", cell: (row) => dateFormat.format(new Date(row.joined)) },
  {
    id: "status",
    header: "Status",
    cell: (row) => {
      const status = employeeStatuses.find(({ value }) => value === row.status);
      return <span className={styles.status} data-tone={status?.tone}>{status?.label}</span>;
    },
  },
];

type EmployeeDialog = { kind: "add" } | { kind: "detail"; row: Employee };

export function EmployeeList() {
  const [rows, setRows] = useState(sampleEmployees);
  const [panel, setPanel] = useState<EmployeeDialog>();
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (panel && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [panel]);

  function closeDialog() {
    dialog.current?.close();
    setPanel(undefined);
  }

  function showDetails(row: Employee) {
    setPanel({ kind: "detail", row });
  }

  function addEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    const role = String(values.get("role") ?? "").trim();
    const email = String(values.get("email") ?? "").trim();
    const phone = String(values.get("phone") ?? "").trim();
    const joined = String(values.get("joined") ?? "");
    const unit = employeeUnits.find((value) => value === values.get("unit"));
    const status = employeeStatuses.find(({ value }) => value === values.get("status"));

    if (!name || !role || !unit || !status) {
      setFormError("Lengkapi nama, jabatan, unit kerja, dan status.");
      return;
    }
    if (Number.isNaN(Date.parse(joined))) {
      setFormError("Masukkan tanggal masuk yang valid.");
      return;
    }
    if (rows.some((row) => row.email.toLowerCase() === email.toLowerCase())) {
      setFormError("Email ini sudah terdaftar di daftar karyawan.");
      return;
    }

    setRows((current) => [
      { id: employeeId(current.length + 1), name, role, email, phone, joined, unit, status: status.value },
      ...current,
    ]);
    setNotice(`${name} ditambahkan ke daftar contoh.`);
    closeDialog();
  }

  return (
    <section className={styles.page} aria-labelledby="employee-heading">
      <div className={styles.pageHeading}>
        <h1 id="employee-heading">Data Karyawan</h1>
        <p>Lihat karyawan, unit kerja, dan status keaktifannya.</p>
      </div>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <DataTable
        label="Daftar karyawan"
        rows={rows}
        columns={[
          { id: "id", header: "NIK", cell: (row) => (
            <button type="button" className={styles.employeeId} onClick={() => showDetails(row)}>{row.id}</button>
          ) },
          ...employeeColumns,
        ]}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        search={{
          placeholder: "Cari nama, NIK, atau email",
          getText: ({ id, name, email }) => `${id} ${name} ${email}`,
        }}
        filters={[
          { id: "status", label: "Status", options: employeeStatuses, getValue: (row) => row.status },
          { id: "unit", label: "Unit kerja", options: units, getValue: (row) => row.unit },
        ]}
        selectable
        pageSize={10}
        toolbarAction={(
          <button
            type="button"
            className={styles.primary}
            onClick={() => {
              setFormError("");
              setPanel({ kind: "add" });
            }}
          >
            <Plus aria-hidden="true" /> Tambah Karyawan
          </button>
        )}
        rowAction={(row) => (
          <button
            className={styles.iconButton}
            type="button"
            aria-label={`Lihat detail ${row.name}`}
            onClick={() => showDetails(row)}
          >
            <Ellipsis aria-hidden="true" />
          </button>
        )}
      />
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-labelledby="employee-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
      >
        {panel && (
          <>
            <div className={styles.dialogHeader}>
              <h2 id="employee-dialog-title">{panel.kind === "add" ? "Tambah Karyawan" : panel.row.name}</h2>
              <button type="button" className={styles.iconButton} aria-label="Tutup dialog" onClick={closeDialog}>
                <X aria-hidden="true" />
              </button>
            </div>
            {panel.kind === "add" ? (
              <form className={styles.form} onSubmit={addEmployee}>
                <p>Data yang ditambah berlaku selama halaman contoh ini terbuka.</p>
                <div className={styles.fields}>
                  <label>Nama lengkap<input name="name" required maxLength={100} /></label>
                  <label>Jabatan<input name="role" required maxLength={80} /></label>
                  <label>Email<input name="email" type="email" required maxLength={160} /></label>
                  <label>No. telepon<input name="phone" type="tel" maxLength={24} /></label>
                  <label>Unit kerja
                    <select name="unit" required defaultValue="">
                      <option value="" disabled>Pilih unit</option>
                      {units.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label>Tanggal masuk<input name="joined" type="date" required /></label>
                  <label>Status
                    <select name="status" defaultValue="active">
                      {employeeStatuses.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </div>
                {formError && <p className={styles.formError} role="alert">{formError}</p>}
                <div className={styles.dialogActions}>
                  <button type="button" className={styles.secondary} onClick={closeDialog}>Batal</button>
                  <button type="submit" className={styles.primary}>Tambah ke Daftar</button>
                </div>
              </form>
            ) : (
              <dl className={styles.details}>
                <div><dt>NIK</dt><dd>{panel.row.id}</dd></div>
                {employeeColumns.filter(({ id }) => id !== "name").map(({ id, header, cell }) => (
                  <div key={id}><dt>{header}</dt><dd>{cell(panel.row, 0)}</dd></div>
                ))}
                <div><dt>Jabatan</dt><dd>{panel.row.role}</dd></div>
              </dl>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
