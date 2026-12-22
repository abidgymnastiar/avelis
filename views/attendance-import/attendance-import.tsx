"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, CircleCheck, Download, Eye, FileSpreadsheet, FolderOpen, Upload, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import illustration from "@/public/attendance/face-id-upload.webp";
import { ImportPreviewDialog } from "./import-preview-dialog";
import { acceptedFileTypes, downloadRecord, formatPeriodRange, loadImportHistory, maxFileSize, previewFile, saveImport, type AttendancePeriod, type ImportPreview, type ImportRecord } from "./import-files";
import styles from "./attendance-import.module.css";

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});
const numberFormat = new Intl.NumberFormat("id-ID");

const columns: DataTableColumn<ImportRecord>[] = [
  { id: "number", header: "No", align: "center", cell: (_, index) => index + 1 },
  {
    id: "name",
    header: "Nama File",
    rowHeader: true,
    cell: ({ name }) => <span className={styles.filename}><FileSpreadsheet aria-hidden="true" />{name}</span>,
  },
  { id: "date", header: "Tanggal Import", cell: ({ importedAt }) => dateFormat.format(new Date(importedAt)) },
  {
    id: "period",
    header: "Periode Absensi",
    cell: ({ period }) => (
      <div className={styles.historyPeriod}>
        <span>{period.name}</span>
        <small>{formatPeriodRange(period)}</small>
      </div>
    ),
  },
  { id: "count", header: "Jumlah Data", align: "center", cell: ({ count }) => numberFormat.format(count) },
  {
    id: "status",
    header: "Status",
    cell: () => <span className={styles.status}><CircleCheck aria-hidden="true" />Berhasil</span>,
  },
];

type Notice = { kind: "success" | "error"; text: string };

export function AttendanceImport() {
  const [history, setHistory] = useState<ImportRecord[]>([]);
  const [periods, setPeriods] = useState<AttendancePeriod[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [historyRequest, setHistoryRequest] = useState(0);
  const [notice, setNotice] = useState<Notice>();
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importError, setImportError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState<ImportPreview>();
  const [details, setDetails] = useState<ImportRecord>();
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const processing = useRef(false);
  const dragDepth = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    loadImportHistory(controller.signal).then(({ records, periods }) => {
      setHistory(records);
      setPeriods(periods);
      setHistoryError("");
    }).catch((error) => {
      if (!controller.signal.aborted) setHistoryError(error instanceof Error ? error.message : "Riwayat import gagal dimuat.");
    }).finally(() => {
      if (!controller.signal.aborted) setHistoryLoading(false);
    });
    return () => controller.abort();
  }, [historyRequest]);

  function retryHistory() {
    setHistoryLoading(true);
    setHistoryError("");
    setHistoryRequest((current) => current + 1);
  }

  async function reviewFiles(files: FileList) {
    if (processing.current || historyLoading || historyError || draft || files.length === 0) return;
    setNotice(undefined);
    setImportError("");

    if (files.length > 1) {
      setNotice({ kind: "error", text: "Pilih satu file untuk setiap impor." });
      return;
    }

    const file = files[0];
    if (!/\.(xls|xlsx|csv)$/i.test(file.name)) {
      setNotice({ kind: "error", text: "Pilih file berformat .xls, .xlsx, atau .csv." });
      return;
    }

    if (file.size === 0 || file.size > maxFileSize) {
      setNotice({ kind: "error", text: "File harus berisi data dengan ukuran maksimal 10 MB." });
      return;
    }

    processing.current = true;
    setPending(true);
    try {
      const preview = await previewFile(file);
      setDraft(preview);
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "File gagal dibaca. Periksa format dan isi file, lalu coba lagi." });
    } finally {
      processing.current = false;
      setPending(false);
    }
  }

  async function importReviewedFile(period: AttendancePeriod) {
    if (!draft || draft.validCount === 0 || processing.current) return;
    processing.current = true;
    setSaving(true);
    setImportError("");
    try {
      const record = await saveImport(draft, period);
      setHistory((current) => [record, ...current]);
      setPeriods((current) => [record.period, ...current.filter((item) => item.id !== record.period.id)]);
      setDraft(undefined);
      const skipped = record.duplicateCount + record.invalidCount;
      setNotice({ kind: "success", text: `${numberFormat.format(record.count)} baris dari ${record.name} berhasil disimpan ke periode ${record.period.name}.${skipped ? ` ${numberFormat.format(record.duplicateCount)} duplikat dan ${numberFormat.format(record.invalidCount)} baris bermasalah dilewati.` : ""}` });
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Data gagal disimpan. Silakan coba lagi.");
    } finally {
      processing.current = false;
      setSaving(false);
    }
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function showDetails(record: ImportRecord) {
    setDetails(record);
    dialog.current?.showModal();
  }

  async function download(record: ImportRecord) {
    try {
      await downloadRecord(record);
    } catch {
      setNotice({ kind: "error", text: `Gagal mengunduh ${record.name}. Silakan coba lagi.` });
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeading}>
        <nav className={styles.breadcrumb} aria-label="Lokasi halaman">
          <Link href="/dashboard">Beranda</Link>
          <ChevronRight aria-hidden="true" />
          <span>Manajemen Absensi</span>
          <ChevronRight aria-hidden="true" />
          <span aria-current="page">Import Data Face ID</span>
        </nav>
        <h1>Import Data Face ID</h1>
        <p>Tinjau berkas ekspor mesin Face ID sebelum diproses menjadi data absensi.</p>
      </div>

      <section className={styles.uploadPanel} aria-labelledby="upload-title">
        <Image
          src={illustration}
          sizes="(max-width: 640px) 132px, 220px"
          className={styles.illustration}
          alt=""
        />
        <div
          className={styles.dropzone}
          data-dragging={dragging}
          aria-busy={pending}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = pending ? "none" : "copy";
          }}
          onDrop={(event) => {
            event.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            void reviewFiles(event.dataTransfer.files);
          }}
        >
          <span className={styles.uploadIcon}><Upload aria-hidden="true" /></span>
          <h2 id="upload-title">Seret dan lepas file di sini</h2>
          <p className={styles.or}>atau</p>
          <input
            type="file"
            ref={fileInput}
            accept={acceptedFileTypes}
            aria-label="File absensi Face ID"
            hidden
            onChange={(event) => {
              if (event.currentTarget.files) void reviewFiles(event.currentTarget.files);
              event.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            className={styles.primary}
            aria-describedby="upload-constraints"
            disabled={pending || historyLoading || Boolean(historyError)}
            onClick={() => fileInput.current?.click()}
          >
            <FolderOpen aria-hidden="true" />
            {pending ? "Membaca File…" : "Pilih File"}
          </button>
          <p className={styles.constraints} id="upload-constraints">
            <span>Format .xls, .xlsx, .csv</span>
            <span>Maksimal 10 MB</span>
          </p>
        </div>
      </section>

      {notice && (
        <p className={styles.notice} data-kind={notice.kind} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.text}
        </p>
      )}

      <section className={styles.history} aria-labelledby="history-title">
        <div className={styles.historyHeading}>
          <h2 id="history-title">Riwayat Import</h2>
          <p>Riwayat file absensi yang telah disimpan berdasarkan periode.</p>
        </div>
        {historyError && <div className={styles.notice} data-kind="error" role="alert">{historyError} <button type="button" className={styles.retryHistory} onClick={retryHistory}>Coba lagi</button></div>}
        <DataTable
          label="Riwayat Import"
          rows={history}
          columns={columns}
          getRowId={({ id }) => id}
          emptyMessage={historyLoading ? "Memuat riwayat import…" : "Belum ada file yang diimpor."}
          rowAction={(record) => (
            <div className={styles.actions}>
              <button className={styles.iconButton} type="button" aria-label={`Unduh ${record.name}`} onClick={() => void download(record)}>
                <Download aria-hidden="true" />
              </button>
              <button className={styles.iconButton} type="button" aria-label={`Lihat detail ${record.name}`} onClick={() => showDetails(record)}>
                <Eye aria-hidden="true" />
              </button>
            </div>
          )}
        />
      </section>

      {draft && <ImportPreviewDialog preview={draft} periods={periods} saving={saving} error={importError} onCancel={() => setDraft(undefined)} onImport={importReviewedFile} />}

      <dialog className={styles.dialog} ref={dialog} aria-labelledby="preview-title">
        <div className={styles.dialogHeading}>
          <h2 id="preview-title">Detail File</h2>
          <button className={styles.iconButton} type="button" aria-label="Tutup detail" onClick={() => dialog.current?.close()}>
            <X aria-hidden="true" />
          </button>
        </div>
        {details && (
          <div className={styles.dialogContent}>
            <dl>
              <div><dt>Nama File</dt><dd>{details.name}</dd></div>
              <div><dt>Lembar</dt><dd>{details.sheet}</dd></div>
              <div><dt>Jumlah Data</dt><dd>{numberFormat.format(details.count)} baris</dd></div>
              <div><dt>Periode Absensi</dt><dd>{details.period.name} ({formatPeriodRange(details.period)})</dd></div>
              <div><dt>Total Baris File</dt><dd>{numberFormat.format(details.totalCount)}</dd></div>
              <div><dt>Duplikat</dt><dd>{numberFormat.format(details.duplicateCount)}</dd></div>
              <div><dt>Data Bermasalah</dt><dd>{numberFormat.format(details.invalidCount)}</dd></div>
            </dl>
            <DataTable<{ id: string; values: string[] }>
              label="Pratinjau baris dan kolom awal"
              rows={details.rows.map((values, index) => ({ id: String(index), values }))}
              columns={details.headers.map((header, index) => ({
                id: String(index),
                header,
                cell: ({ values }) => <span className={styles.previewValue} title={values[index]}>{values[index] || "–"}</span>,
              }))}
              getRowId={({ id }) => id}
            />
          </div>
        )}
      </dialog>
    </div>
  );
}
