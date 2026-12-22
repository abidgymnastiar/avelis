import { useEffect, useRef, useState } from "react";
import { CalendarDays, CircleCheck, FileSpreadsheet, Fingerprint, Plus, TriangleAlert, Upload, Users, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { formatPeriodRange, type AttendancePeriod, type ImportPreview, type PreviewRow } from "./import-files";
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

export function ImportPreviewDialog({ preview, periods, saving, error, onCancel, onImport }: {
  preview: ImportPreview;
  periods: AttendancePeriod[];
  saving: boolean;
  error: string;
  onCancel: () => void;
  onImport: (period: AttendancePeriod) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [selectedPeriodId, setSelectedPeriodId] = useState("");
  const [creatingPeriod, setCreatingPeriod] = useState(periods.length === 0);
  const [periodName, setPeriodName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const issueCount = preview.rows.length - preview.validCount;
  const { size } = preview.file;
  const fileSize = size < 1024
    ? `${numbers.format(size)} B`
    : size < 1024 * 1024
      ? `${numbers.format(size / 1024)} KB`
      : `${numbers.format(size / (1024 * 1024))} MB`;
  const scanRange = preview.period && (preview.period.from === preview.period.to
    ? dates.format(preview.period.from)
    : dates.formatRange(preview.period.from, preview.period.to));
  const selectedPeriod = creatingPeriod
    ? { id: "", name: periodName.trim(), startDate, endDate }
    : periods.find(({ id }) => id === selectedPeriodId);
  const periodValid = Boolean(selectedPeriod?.name && selectedPeriod.startDate && selectedPeriod.endDate
    && selectedPeriod.startDate <= selectedPeriod.endDate);
  const outsidePeriod = periodValid && selectedPeriod && preview.period
    && (preview.period.from < Date.parse(selectedPeriod.startDate) || preview.period.to > Date.parse(selectedPeriod.endDate));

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
    if (saving) return;
    dialog.current?.close();
    onCancel();
  }

  function confirmImport() {
    if (saving || !selectedPeriod || !periodValid || preview.validCount === 0) return;
    void onImport(selectedPeriod);
  }

  return (
    <dialog
      ref={dialog}
      className={`${styles.dialog} ${styles.previewDialog}`}
      aria-labelledby="review-title"
      aria-describedby="review-description"
      aria-busy={saving}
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
        <button type="button" className={styles.iconButton} aria-label="Tutup preview" disabled={saving} onClick={cancel}>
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
            <span>{scanRange ? "Rentang Tanggal Scan" : "Lembar File"}</span>
            <p>{scanRange && <CalendarDays aria-hidden="true" />}{scanRange ?? preview.sheet}</p>
          </div>
        </div>

        <section className={styles.periodSection} aria-labelledby="period-title">
          <div className={styles.periodHeader}>
            <h3 id="period-title"><CalendarDays aria-hidden="true" />Periode Absensi</h3>
            <button type="button" className={styles.newPeriodButton} aria-expanded={creatingPeriod} disabled={saving} onClick={() => setCreatingPeriod((current) => !current)}>
              {creatingPeriod ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {creatingPeriod ? "Batal Buat Periode" : "Buat Periode Baru"}
            </button>
          </div>

          {creatingPeriod ? (
            <div className={styles.periodFields}>
              <label>
                Nama Periode
                <input type="text" value={periodName} onChange={(event) => setPeriodName(event.target.value)} placeholder="Contoh: Desember 2026" disabled={saving} required />
              </label>
              <label>
                Tanggal Mulai
                <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} disabled={saving} required />
              </label>
              <label>
                Tanggal Akhir
                <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} disabled={saving} required />
              </label>
            </div>
          ) : (
            <div className={styles.periodFields}>
              <label className={styles.periodSelect}>
                Pilih Periode
                <select value={selectedPeriodId} onChange={(event) => setSelectedPeriodId(event.target.value)} disabled={saving} required>
                  <option value="">Pilih periode yang tersedia</option>
                  {periods.map((period) => (
                    <option key={period.id} value={period.id}>{period.name} ({formatPeriodRange(period)})</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {creatingPeriod && startDate && endDate && startDate > endDate && (
            <p className={styles.periodWarning} role="alert">Tanggal akhir harus sama dengan atau setelah tanggal mulai.</p>
          )}
          {outsidePeriod && (
            <p className={styles.periodWarning} role="status"><TriangleAlert aria-hidden="true" />Rentang tanggal scan di file berada di luar periode yang dipilih.</p>
          )}
          {creatingPeriod && periodValid && <p className={styles.periodHint}>Periode baru akan ditambahkan saat data diimpor.</p>}
        </section>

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
        {error && <p className={styles.importError} role="alert">{error}</p>}
        {!error && issueCount > 0 && <p>{preview.validCount ? `${numbers.format(preview.validCount)} baris valid akan disimpan.` : "Tidak ada data baru yang dapat diimpor."}</p>}
        <button type="button" className={styles.cancelButton} disabled={saving} onClick={cancel}>Batal</button>
        <button type="button" className={styles.importButton} disabled={saving || preview.validCount === 0 || !periodValid} onClick={confirmImport}>
          <Upload aria-hidden="true" /> {saving ? "Menyimpan…" : "Import Data"}
        </button>
      </footer>
    </dialog>
  );
}
