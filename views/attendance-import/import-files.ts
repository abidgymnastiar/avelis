export const acceptedFileTypes = ".xls,.xlsx,.csv";
export const maxFileSize = 10 * 1024 * 1024;

type HistoryPreview = {
  sheet: string;
  headers: string[];
  rows: string[][];
  count: number;
};

export type AttendancePeriod = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
};

export type ImportRecord = HistoryPreview & {
  id: string;
  name: string;
  importedAt: string;
  period: AttendancePeriod;
  file?: File;
};

const periodDateFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });

export function formatPeriodRange(period: AttendancePeriod) {
  const start = periodDateFormat.format(new Date(period.startDate));
  const end = periodDateFormat.format(new Date(period.endDate));
  return period.startDate === period.endDate ? start : `${start} – ${end}`;
}

const novemberPeriod: AttendancePeriod = {
  id: "2026-11", name: "November 2026", startDate: "2026-10-15", endDate: "2026-11-14",
};
const decemberPeriod: AttendancePeriod = {
  id: "2026-12", name: "Desember 2026", startDate: "2026-11-15", endDate: "2026-12-14",
};

const sampleColumns = ["NIK", "Tanggal", "Jam", "Keterangan"];

function sampleRow(date: string, index: number) {
  const employee = String(index % 156 + 1).padStart(3, "0");
  const hour = index % 2 === 0 ? "08" : "17";
  const minute = String(index % 60).padStart(2, "0");
  return [`AVL-${employee}`, date, `${hour}:${minute}`, hour === "08" ? "Masuk" : "Pulang"];
}

export const sampleImports: ImportRecord[] = [
  { date: "16", time: "09:24", count: 3482, period: decemberPeriod },
  { date: "15", time: "09:18", count: 3479, period: decemberPeriod },
  { date: "14", time: "09:20", count: 3476, period: novemberPeriod },
  { date: "13", time: "09:15", count: 3471, period: novemberPeriod },
].map(({ date, time, count, period }) => ({
  id: `sample-${date}`,
  name: `Absensi_FaceID_${date}-11-2026.xlsx`,
  importedAt: `2026-11-${date}T${time}:00+07:00`,
  period,
  sheet: "Absensi",
  headers: sampleColumns,
  rows: Array.from({ length: 5 }, (_, index) => sampleRow(`${date}/11/2026`, index)),
  count,
}));

export type PreviewColumn = { index: number; label: string };

export type PreviewRow = {
  id: string;
  number: number;
  values: Record<number, string>;
  issue?: string;
};

export type ImportPreview = {
  file: File;
  sheet: string;
  columns: PreviewColumn[];
  rows: PreviewRow[];
  validCount: number;
  duplicateCount: number;
  uniqueEmployeeCount: number | null;
  period?: { from: number; to: number };
};

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function readDay(value: string) {
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[\sT]|$)/.exec(value);
  const local = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[\sT]|$)/.exec(value);
  const parts = iso ? [iso[1], iso[2], iso[3]] : local && [local[3], local[2], local[1]];
  if (!parts) return undefined;

  const [year, month, day] = parts.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined;
  return date.valueOf();
}

export async function previewFile(file: File): Promise<ImportPreview | null> {
  const [{ read, utils }, contents] = await Promise.all([import("xlsx"), file.arrayBuffer()]);
  const workbook = read(contents, { type: "array", sheets: 0, raw: true, cellDates: true, cellFormula: false, cellHTML: false });
  const name = workbook.SheetNames[0];
  const sheet = workbook.Sheets[name];
  if (!sheet) return null;

  const worksheetRows = new Map<number, Record<number, string>>();
  const columnNumbers = new Set<number>();
  for (const [address, cell] of Object.entries(sheet)) {
    if (address.startsWith("!") || cell.v == null || String(cell.v).trim() === "") continue;
    const { r, c } = utils.decode_cell(address);
    const values = worksheetRows.get(r) ?? {};
    values[c] = String(cell.w ?? cell.v).trim();
    worksheetRows.set(r, values);
    columnNumbers.add(c);
  }

  if (worksheetRows.size < 2) return null;

  const [[, header], ...data] = [...worksheetRows.entries()].sort(([a], [b]) => a - b);
  const columns = [...columnNumbers].sort((a, b) => a - b).map((index) => ({
    index,
    label: header[index] || `Kolom ${utils.encode_col(index)}`,
  }));
  const columnIndex = (...aliases: string[]) => columns.find(({ label }) => aliases.includes(normalizeHeader(label)))?.index;
  const employeeColumn = columnIndex("nip", "nik", "idkaryawan", "employeeid", "userid", "pin");
  const scanColumn = columnIndex("tanggalscan", "waktuscan", "scandatetime", "timestamp", "datetime");
  const dateColumn = columnIndex("tanggal", "tanggalabsen", "scandate", "date");
  const timeColumn = columnIndex("jam", "scantime", "time");
  const directionColumn = columnIndex("io", "inout", "arah", "keterangan");
  const employeeIds = new Set<string>();
  const seen = new Set<string>();
  let validCount = 0;
  let duplicateCount = 0;
  let period: ImportPreview["period"];

  const rows = data.map(([sheetRow, values], index): PreviewRow => {
    const valueAt = (column: number | undefined) => column === undefined ? "" : values[column] ?? "";
    const employeeId = valueAt(employeeColumn).toUpperCase();
    const scan = valueAt(scanColumn);
    const date = valueAt(dateColumn);
    const time = valueAt(timeColumn);
    if (employeeId) employeeIds.add(employeeId);

    const scanDate = scan ? scanColumn : dateColumn;
    const cell = scanDate === undefined ? undefined : sheet[utils.encode_cell({ r: sheetRow, c: scanDate })];
    const day = cell?.v instanceof Date && !Number.isNaN(cell.v.valueOf())
      ? Date.UTC(cell.v.getUTCFullYear(), cell.v.getUTCMonth(), cell.v.getUTCDate())
      : readDay(scan || date);
    if (day !== undefined) {
      period = period ? { from: Math.min(period.from, day), to: Math.max(period.to, day) } : { from: day, to: day };
    }

    const datePart = scan || date;
    const timestamp = datePart && time && !/\d:\d{2}/.test(datePart) ? `${datePart} ${time}` : scan;
    const identity = employeeId && timestamp
      ? JSON.stringify([employeeId, timestamp, valueAt(directionColumn).toLowerCase()])
      : JSON.stringify(values);
    let issue: string | undefined;
    if (employeeColumn !== undefined && !employeeId) issue = "NIP atau NIK kosong";
    else if (scanColumn !== undefined && !scan && !(date && time)) issue = "Waktu scan kosong";
    else if (!scan && (dateColumn !== undefined && !date || timeColumn !== undefined && !time)) issue = "Tanggal atau jam kosong";
    else if (seen.has(identity)) {
      issue = "Data duplikat di file ini";
      duplicateCount += 1;
    } else {
      seen.add(identity);
      validCount += 1;
    }

    return { id: String(sheetRow), number: index + 1, values, issue };
  });

  return {
    file,
    sheet: name,
    columns,
    rows,
    validCount,
    duplicateCount,
    uniqueEmployeeCount: employeeColumn === undefined ? null : employeeIds.size,
    period,
  };
}

export function confirmPreview(preview: ImportPreview, id: string, period: AttendancePeriod): ImportRecord {
  const columns = preview.columns.slice(0, 9);
  return {
    id,
    name: preview.file.name,
    file: preview.file,
    importedAt: new Date().toISOString(),
    period,
    sheet: preview.sheet,
    headers: columns.map(({ label }) => label),
    rows: preview.rows.filter((row) => !row.issue).slice(0, 5)
      .map(({ values }) => columns.map(({ index }) => values[index] ?? "")),
    count: preview.validCount,
  };
}

export async function downloadRecord(record: ImportRecord) {
  if (record.file) {
    const url = URL.createObjectURL(record.file);
    const link = document.createElement("a");
    link.href = url;
    link.download = record.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  const { utils, writeFile } = await import("xlsx");
  const date = record.rows[0][1];
  const rows = Array.from({ length: record.count }, (_, index) => sampleRow(date, index));
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, utils.aoa_to_sheet([record.headers, ...rows]), record.sheet);
  writeFile(workbook, record.name);
}
