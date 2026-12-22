export const acceptedFileTypes = ".xls,.xlsx,.csv";
export const maxFileSize = 10 * 1024 * 1024;

export type AttendancePeriod = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
};

export type ImportRecord = {
  id: string;
  name: string;
  importedAt: string;
  period: AttendancePeriod;
  sheet: string;
  headers: string[];
  rows: string[][];
  count: number;
  totalCount: number;
  duplicateCount: number;
  invalidCount: number;
};

export type ImportHistory = {
  records: ImportRecord[];
  periods: AttendancePeriod[];
};

export type PreviewColumn = { index: number; label: string };

export type PreviewRow = {
  id: string;
  number: number;
  values: Record<number, string>;
  issue?: string;
};

export type PreviewData = {
  sheet: string;
  columns: PreviewColumn[];
  rows: PreviewRow[];
  validCount: number;
  duplicateCount: number;
  uniqueEmployeeCount: number;
  period?: { from: number; to: number };
};

export type ImportPreview = PreviewData & { file: File };

const periodDateFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
const importEndpoint = "/api/attendance-import";

export function formatPeriodRange(period: AttendancePeriod) {
  const start = periodDateFormat.format(new Date(period.startDate));
  const end = periodDateFormat.format(new Date(period.endDate));
  return period.startDate === period.endDate ? start : `${start} – ${end}`;
}

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "Permintaan gagal. Silakan coba lagi.");
  return data as T;
}

export async function loadImportHistory(signal?: AbortSignal) {
  const response = await fetch(importEndpoint, { cache: "no-store", signal });
  return readResponse<ImportHistory>(response);
}

export async function previewFile(file: File): Promise<ImportPreview> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${importEndpoint}/preview`, { method: "POST", body: form });
  const preview = await readResponse<PreviewData>(response);
  return { ...preview, file };
}

export async function saveImport(preview: ImportPreview, period: AttendancePeriod): Promise<ImportRecord> {
  const form = new FormData();
  form.append("file", preview.file);
  form.append("periodId", period.id);
  form.append("periodName", period.name);
  form.append("startDate", period.startDate);
  form.append("endDate", period.endDate);
  const response = await fetch(importEndpoint, { method: "POST", body: form });
  return readResponse<ImportRecord>(response);
}

export async function downloadRecord(record: ImportRecord) {
  const response = await fetch(`${importEndpoint}/${encodeURIComponent(record.id)}/download`, { cache: "no-store" });
  if (!response.ok) throw new Error("File gagal diunduh.");
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = record.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
