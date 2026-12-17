import { useEffect, useRef, useState } from "react";
import { CalendarDays, CircleCheck, FileSpreadsheet, Fingerprint, TriangleAlert, Upload, Users, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import type { ImportPreview, PreviewRow } from "./import-files";
import styles from "./attendance-import.module.css";

const numbers = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const dates = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
const numberColumn: DataTableColumn<PreviewRow> = {
  id: "number",
  header: "No",
  align: "center",
  cell: ({ number }) => number,
};
const issueColumn: DataTableColumn<PreviewRow> = {
  id: "issue",
  header: "Catatan",
  cell: ({ issue }) => <span className={styles.issue}>{issue}</span>,
};

export function ImportPreviewDialog({ preview, onCancel, onImport }: {
  preview: ImportPreview;
  onCancel: () => void;
  onImport: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const issueCount = preview.rows.length - preview.validCount;
  const { size } = preview.file;
  const fileSize = size < 1024
    ? `${numbers.format(size)} B`
    : size < 1024 * 1024
      ? `${numbers.format(size / 1024)} KB`
      : `${numbers.format(size / (1024 * 1024))} MB`;
  const period = preview.period && (preview.period.from === preview.period.to
    ? dates.format(preview.period.from)
    : dates.formatRange(preview.period.from, preview.period.to));

  const metrics = [
    { label: "Total Data", value: preview.rows.length, icon: Users, tone: "blue" },
    { label: "Data Valid", value: preview.validCount, icon: CircleCheck, tone: "green" },
    { label: "Data Duplikat", value: preview.duplicateCount, icon: TriangleAlert, tone: "amber" },
    { label: "NIP / NIK Unik", value: preview.uniqueEmployeeCount, icon: Fingerprint, tone: "violet" },
  ] as const;

  const columns = preview.columns.map(({ index, label }): DataTableColumn<PreviewRow> => ({
    id: String(index),
    header: label,
    cell: (row) => {
      const value = row.values[index];
      const direction = /^(i\/o|in\s*\/?\s*out|arah|keterangan)$/i.test(label.trim()) ? value?.toLowerCase() : undefined;
      if (direction === "masuk" || direction === "keluar") {
        return <span className={styles.scanDirection} data-direction={direction}>{value}</span>;
      }
      return <span className={styles.previewValue} title={value}>{value || "–"}</span>;
    },
  }));

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function cancel() {
    dialog.current?.close();
    onCancel();
  }

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${styles.previewDialog}`}
      aria-labelledby="review-title"
      aria-describedby="review-description"
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
    >
      <header className={styles.reviewHeader}>
        <span className={styles.fileIcon}><FileSpreadsheet aria-hidden="true" /></span>
        <div>
          <h2 id="review-title">Preview Data Import</h2>
          <p id="review-description">Periksa isi file sebelum mengimpor data.</p>
        </div>
        <button type="button" className={styles.iconButton} aria-label="Tutup preview" onClick={cancel}>
          <X aria-hidden="true" />
        </button>
      </header>

      <div className={styles.reviewContent}>
        <div className={styles.fileSummary}>
          <span className={styles.fileIcon}><FileSpreadsheet aria-hidden="true" /></span>
          <div className={styles.fileInfo}>
            <strong>{preview.file.name}</strong>
            <p>
              <span>Ukuran {fileSize}</span>
              <span>{numbers.format(preview.rows.length)} baris</span>
            </p>
          </div>
          <div className={styles.filePeriod}>
            <span>{period ? "Periode Absensi" : "Lembar File"}</span>
            <p>{period && <CalendarDays aria-hidden="true" />}{period ?? preview.sheet}</p>
          </div>
        </div>

        <dl className={styles.reviewMetrics}>
          {metrics.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} data-tone={tone} className={styles.reviewMetric}>
              <span className={styles.metricIcon}><Icon aria-hidden="true" /></span>
              <div>
                <dt>{label}</dt>
                <dd>{value === null ? "–" : numbers.format(value)}</dd>
              </div>
            </div>
          ))}
        </dl>

        <DataTable<PreviewRow>
          label={issuesOnly ? "Data Bermasalah" : "Preview Data"}
          rows={issuesOnly ? preview.rows.filter((row) => row.issue) : preview.rows}
          columns={[numberColumn, ...columns, ...(issuesOnly ? [issueColumn] : [])]}
          getRowId={({ id }) => id}
          pageSize={10}
          emptyMessage="Tidak ada data bermasalah."
          toolbarStart={(
            <div className={styles.reviewTabs} role="group" aria-label="Tampilan data impor">
              <button type="button" aria-pressed={!issuesOnly} onClick={() => setIssuesOnly(false)}>Preview Data</button>
              <button type="button" aria-pressed={issuesOnly} onClick={() => setIssuesOnly(true)}>
                Data Bermasalah <span>{numbers.format(issueCount)}</span>
              </button>
            </div>
          )}
          search={{
            placeholder: "Cari NIP, nama, atau unit kerja…",
            getText: ({ values, issue }) => `${Object.values(values).join(" ")} ${issue ?? ""}`,
          }}
        />
      </div>

      <footer className={styles.reviewFooter}>
        {issueCount > 0 && <p>{numbers.format(preview.validCount)} baris valid akan diimpor ke riwayat sesi.</p>}
        <button type="button" className={styles.cancelButton} onClick={cancel}>Batal</button>
        <button type="button" className={styles.importButton} disabled={preview.validCount === 0} onClick={onImport}>
          <Upload aria-hidden="true" /> Import Data
        </button>
      </footer>
    </dialog>
  );
}
