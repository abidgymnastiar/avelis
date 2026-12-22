"use client";

import { Pencil, Trash2, TriangleAlert, Upload, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import type { AttendancePeriod } from "@/views/attendance-import/import-files";
import styles from "./period-list.module.css";

type PeriodRow = AttendancePeriod & {
  dayCount: number;
  importCount: number;
  attendanceCount: number;
};

type PeriodDialog = { kind: "edit" | "delete"; row: PeriodRow };

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const columns: DataTableColumn<PeriodRow>[] = [
  { id: "number", header: "No", align: "center", cell: (_, index) => index + 1 },
  { id: "name", header: "Nama Periode", rowHeader: true, cell: (row) => row.name },
  { id: "start", header: "Tanggal Mulai", cell: (row) => dateFormat.format(new Date(row.startDate)) },
  { id: "end", header: "Tanggal Akhir", cell: (row) => dateFormat.format(new Date(row.endDate)) },
  { id: "days", header: "Jumlah Hari", align: "center", cell: (row) => `${row.dayCount} hari` },
  { id: "imports", header: "Jumlah Import", align: "center", cell: (row) => row.importCount },
];

function hasData(row: PeriodRow) {
  return row.importCount > 0 || row.attendanceCount > 0;
}

export function PeriodList({ rows }: { rows: PeriodRow[] }) {
  const router = useRouter();
  const [panel, setPanel] = useState<PeriodDialog>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (panel && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [panel]);

  function open(next: PeriodDialog) {
    setError("");
    setPanel(next);
  }

  function closeDialog() {
    dialog.current?.close();
    setPanel(undefined);
  }

  async function send(row: PeriodRow, init: RequestInit, success: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/attendance-period/${row.id}`, init);
      const result = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) {
        setError(result.message ?? "Periode gagal diproses. Silakan coba lagi.");
        return;
      }
      setNotice(success);
      closeDialog();
      router.refresh();
    } catch {
      setError("Koneksi gagal. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>, row: PeriodRow) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      name: String(form.get("name") ?? ""),
      startDate: hasData(row) ? row.startDate : String(form.get("startDate") ?? ""),
      endDate: hasData(row) ? row.endDate : String(form.get("endDate") ?? ""),
    };
    void send(row, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }, `Periode ${body.name.trim()} berhasil diperbarui.`);
  }

  return (
    <>
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <DataTable
        label="Daftar Periode"
        title="Daftar Periode"
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        search={{
          placeholder: "Cari periode...",
          getText: (row) => [
            row.name,
            row.startDate,
            row.endDate,
            dateFormat.format(new Date(row.startDate)),
            dateFormat.format(new Date(row.endDate)),
          ].join(" "),
        }}
        toolbarAction={
          <Link href="/attendance-management/import-face-id" prefetch={false} className={styles.primary}>
            <Upload aria-hidden="true" /> Import Data Face ID
          </Link>
        }
        rowAction={(row) => (
          <div className={styles.actions}>
            <button type="button" className={styles.iconButton} aria-label={`Edit ${row.name}`} onClick={() => open({ kind: "edit", row })}>
              <Pencil aria-hidden="true" />
            </button>
            <button type="button" className={styles.iconButton} data-danger aria-label={`Hapus ${row.name}`} onClick={() => open({ kind: "delete", row })}>
              <Trash2 aria-hidden="true" />
            </button>
          </div>
        )}
        pageSize={10}
        emptyMessage="Belum ada periode absensi. Tambahkan periode melalui import data Face ID."
      />
      <dialog
        className={styles.dialog}
        ref={dialog}
        aria-labelledby="period-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!busy) closeDialog();
        }}
      >
        {panel && (
          <>
            <div className={styles.dialogHeader}>
              <h2 id="period-dialog-title">{panel.kind === "edit" ? "Edit Periode" : "Hapus Periode"}</h2>
              <button type="button" className={styles.iconButton} aria-label="Tutup dialog" disabled={busy} onClick={closeDialog}>
                <X aria-hidden="true" />
              </button>
            </div>
            {panel.kind === "edit" ? (
              <form className={styles.form} onSubmit={(event) => save(event, panel.row)}>
                {hasData(panel.row) && (
                  <p className={styles.hint}>
                    Periode ini sudah memiliki data import atau absensi, sehingga hanya nama yang dapat diubah.
                  </p>
                )}
                <div className={styles.fields}>
                  <label className={styles.wide}>Nama periode
                    <input name="name" required maxLength={100} defaultValue={panel.row.name} />
                  </label>
                  <label>Tanggal mulai
                    <input name="startDate" type="date" required defaultValue={panel.row.startDate} disabled={hasData(panel.row)} />
                  </label>
                  <label>Tanggal akhir
                    <input name="endDate" type="date" required defaultValue={panel.row.endDate} disabled={hasData(panel.row)} />
                  </label>
                </div>
                {error && <p className={styles.formError} role="alert">{error}</p>}
                <div className={styles.dialogActions}>
                  <button type="button" className={styles.secondary} disabled={busy} onClick={closeDialog}>Batal</button>
                  <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</button>
                </div>
              </form>
            ) : (
              <div className={styles.form}>
                <p>
                  Hapus periode <strong>{panel.row.name}</strong> ({dateFormat.format(new Date(panel.row.startDate))} –{" "}
                  {dateFormat.format(new Date(panel.row.endDate))})?
                </p>
                {hasData(panel.row) && (
                  <p className={styles.warning}>
                    <TriangleAlert aria-hidden="true" />
                    <span>
                      Seluruh data harian periode ini akan dihapus permanen: {panel.row.importCount} import dan{" "}
                      {panel.row.attendanceCount} data absensi harian beserta koreksinya.
                    </span>
                  </p>
                )}
                <p className={styles.hint}>
                  Data karyawan, departemen, dan perangkat tidak ikut dihapus karena dipakai di periode lain.
                </p>
                {error && <p className={styles.formError} role="alert">{error}</p>}
                <div className={styles.dialogActions}>
                  <button type="button" className={styles.secondary} disabled={busy} onClick={closeDialog}>Batal</button>
                  <button
                    type="button"
                    className={styles.danger}
                    disabled={busy}
                    onClick={() => void send(panel.row, { method: "DELETE" }, `Periode ${panel.row.name} berhasil dihapus.`)}
                  >
                    {busy ? "Menghapus..." : "Hapus Periode"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
