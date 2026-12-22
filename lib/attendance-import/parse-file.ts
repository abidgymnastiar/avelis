import { createHash } from "node:crypto";
import { read, SSF, utils, type CellObject } from "xlsx";
import { maxFileSize, type PreviewColumn, type PreviewData, type PreviewRow } from "@/views/attendance-import/import-files";

const dayMilliseconds = 24 * 60 * 60 * 1000;
const jakartaOffset = 7 * 60 * 60 * 1000;

export class ImportError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

export type ParsedScan = {
  key: string;
  nip: string;
  pin: string;
  employeeName: string;
  position: string | null;
  workUnit: string;
  department: string;
  serialNumber: string;
  deviceName: string;
  scannedAt: string;
  verification: string | null;
  io: number;
  workcode: string | null;
  rawData: Record<string, string>;
};

type ParsedRow = PreviewRow & { scan?: ParsedScan; duplicate?: boolean };

export type ParsedImport = {
  sheet: string;
  columns: PreviewColumn[];
  rows: ParsedRow[];
  period?: PreviewData["period"];
};

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function calendarDay(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined;
  return date.valueOf();
}

function readDate(value: string) {
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[\sT]+(.+))?$/.exec(value);
  const local = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(.+))?$/.exec(value);
  const parts = iso ? [iso[1], iso[2], iso[3]] : local && [local[3], local[2], local[1]];
  if (!parts) return undefined;
  const [year, month, day] = parts.map(Number);
  const timestamp = calendarDay(year, month, day);
  if (timestamp === undefined) return undefined;
  return { day: timestamp, time: (iso ?? local)?.[4] };
}

function readTime(value: string) {
  const time = /^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/.exec(value.trim());
  if (!time) return undefined;
  const hour = Number(time[1]);
  const minute = Number(time[2]);
  const second = Number(time[3] ?? 0);
  if (hour > 23 || minute > 59 || second > 59) return undefined;
  return ((hour * 60 + minute) * 60 + second) * 1000;
}

function readDateCell(cell: CellObject | undefined, value: string, date1904: boolean) {
  if (typeof cell?.v === "number") {
    const parsed = SSF.parse_date_code(Math.floor(cell.v), { date1904 });
    if (!parsed) return undefined;
    const day = calendarDay(parsed.y, parsed.m, parsed.d);
    if (day === undefined) return undefined;
    const milliseconds = Math.round((cell.v - Math.floor(cell.v)) * dayMilliseconds);
    return { day: day + Math.floor(milliseconds / dayMilliseconds) * dayMilliseconds, time: milliseconds % dayMilliseconds };
  }
  const parsed = readDate(value);
  if (!parsed) return undefined;
  const time = parsed.time ? readTime(parsed.time) : undefined;
  return { day: parsed.day, time };
}

function readTimeCell(cell: CellObject | undefined, value: string) {
  if (typeof cell?.v === "number" && cell.v >= 0 && cell.v < 1) {
    return Math.round(cell.v * dayMilliseconds);
  }
  return readTime(value);
}

function readDirection(value: string) {
  const direction = normalizeHeader(value);
  if (["1", "in", "masuk", "checkin"].includes(direction)) return 1;
  if (["2", "out", "keluar", "pulang", "checkout"].includes(direction)) return 2;
  return undefined;
}

export async function readImportForm(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new ImportError("File impor tidak dapat dibaca.");
  }
  const file = form.get("file");
  if (!(file instanceof File) || !/\.(xls|xlsx|csv)$/i.test(file.name)) {
    throw new ImportError("Pilih file berformat .xls, .xlsx, atau .csv.");
  }
  if (file.size === 0 || file.size > maxFileSize) {
    throw new ImportError("File harus berisi data dengan ukuran maksimal 10 MB.");
  }
  return { form, file, content: new Uint8Array(await file.arrayBuffer()) };
}

export function parseImportFile(content: Uint8Array): ParsedImport {
  let workbook;
  try {
    workbook = read(content, { type: "array", sheets: 0, raw: true, cellDates: false, cellFormula: false, cellHTML: false });
  } catch {
    throw new ImportError("File gagal dibaca. Periksa format dan isi file, lalu coba lagi.");
  }
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) throw new ImportError("File tidak memiliki lembar absensi.");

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
  if (worksheetRows.size < 2) throw new ImportError("File perlu berisi satu baris judul dan setidaknya satu baris data.");

  const [[, header], ...data] = [...worksheetRows.entries()].sort(([a], [b]) => a - b);
  const columns = [...columnNumbers].sort((a, b) => a - b).map((index) => ({
    index,
    label: header[index] || `Kolom ${utils.encode_col(index)}`,
  }));
  const columnIndex = (...aliases: string[]) => aliases.map((alias) => columns.find(({ label }) => normalizeHeader(label) === alias)?.index).find((index) => index !== undefined);
  const nipColumn = columnIndex("nip", "nik", "idkaryawan", "employeeid", "userid", "pin");
  const pinColumn = columnIndex("pin");
  const nameColumn = columnIndex("nama", "namakaryawan", "name", "employeename");
  const jobColumn = columnIndex("jabatan", "position", "jobtitle");
  const departmentColumn = columnIndex("departemen", "department", "bagian");
  const unitColumn = columnIndex("unitkerja", "unit", "workunit");
  const serialColumn = columnIndex("sn", "serialnumber", "nomorseri");
  const machineColumn = columnIndex("mesin", "device", "machine", "namamesin");
  const verificationColumn = columnIndex("verifikasi", "verification");
  const workcodeColumn = columnIndex("workcode", "kodekerja");
  const scanColumn = columnIndex("tanggalscan", "waktuscan", "scandatetime", "timestamp", "datetime");
  const dateColumn = columnIndex("tanggal", "tanggalabsen", "scandate", "date");
  const timeColumn = columnIndex("jam", "scantime", "time");
  const directionColumn = columnIndex("io", "inout", "arah", "keterangan");
  const requiredColumns: [string, number | undefined][] = [
    ["NIP/NIK", nipColumn], ["Nama", nameColumn], ["Departemen", departmentColumn],
    ["Unit Kerja", unitColumn], ["SN", serialColumn], ["I/O", directionColumn],
  ];
  const missing = requiredColumns.filter(([, index]) => index === undefined).map(([label]) => label);
  if (scanColumn === undefined && (dateColumn === undefined || timeColumn === undefined)) missing.push("Tanggal scan atau Tanggal dan Jam");
  if (missing.length) throw new ImportError(`Kolom wajib belum tersedia: ${missing.join(", ")}.`);

  const seen = new Set<string>();
  const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
  let period: ParsedImport["period"];

  const rows = data.map(([sheetRow, values], index): ParsedRow => {
    const valueAt = (column: number | undefined) => column === undefined ? "" : values[column] ?? "";
    const cellAt = (column: number | undefined): CellObject | undefined => column === undefined ? undefined : sheet[utils.encode_cell({ r: sheetRow, c: column })];
    const row: ParsedRow = { id: String(sheetRow), number: index + 1, values };
    const nip = valueAt(nipColumn).toUpperCase();
    const employeeName = valueAt(nameColumn);
    const workUnit = valueAt(unitColumn);
    const department = valueAt(departmentColumn);
    const serialNumber = valueAt(serialColumn).toUpperCase();
    const pin = valueAt(pinColumn).toUpperCase() || nip;
    const io = readDirection(valueAt(directionColumn));
    const combined = readDateCell(cellAt(scanColumn), valueAt(scanColumn), date1904);
    const separate = readDateCell(cellAt(dateColumn), valueAt(dateColumn), date1904);
    const day = combined?.day ?? separate?.day;
    const time = combined?.time ?? readTimeCell(cellAt(timeColumn), valueAt(timeColumn));

    if (day !== undefined) {
      period = period ? { from: Math.min(period.from, day), to: Math.max(period.to, day) } : { from: day, to: day };
    }
    if (!nip) row.issue = "NIP atau NIK kosong";
    else if (!employeeName) row.issue = "Nama karyawan kosong";
    else if (!workUnit || !department) row.issue = "Unit kerja atau departemen kosong";
    else if (!serialNumber) row.issue = "Serial number mesin kosong";
    else if (day === undefined || time === undefined || time >= dayMilliseconds) row.issue = "Tanggal atau jam scan tidak valid";
    else if (io === undefined) row.issue = "I/O harus berisi Masuk (1) atau Keluar (2)";
    if (row.issue || day === undefined || time === undefined || io === undefined) return row;

    const scannedAt = new Date(day + time - jakartaOffset).toISOString();
    const key = createHash("sha256").update(JSON.stringify([serialNumber, pin, scannedAt, io])).digest("hex");
    row.scan = {
      key, nip, pin, employeeName, workUnit, department, serialNumber, scannedAt, io,
      position: valueAt(jobColumn) || null,
      deviceName: valueAt(machineColumn) || serialNumber,
      verification: valueAt(verificationColumn) || null,
      workcode: valueAt(workcodeColumn) || null,
      rawData: Object.fromEntries(columns.map(({ index, label }) => [label, values[index] ?? ""])),
    };
    if (seen.has(key)) {
      row.issue = "Data duplikat di file ini";
      row.duplicate = true;
    } else {
      seen.add(key);
    }
    return row;
  });

  return { sheet: sheetName, columns, rows, period };
}

export function previewData(parsed: ParsedImport, existingKeys: Set<string>): PreviewData {
  let validCount = 0;
  let duplicateCount = 0;
  const employees = new Set<string>();
  const rows = parsed.rows.map(({ scan, duplicate, issue, ...row }) => {
    if (scan) employees.add(scan.nip);
    if (duplicate || (scan && existingKeys.has(scan.key))) {
      duplicateCount += 1;
      return { ...row, issue: issue ?? "Data sudah pernah diimpor" };
    }
    if (scan && !issue) validCount += 1;
    return { ...row, issue };
  });
  return {
    sheet: parsed.sheet,
    columns: parsed.columns,
    rows,
    validCount,
    duplicateCount,
    uniqueEmployeeCount: employees.size,
    period: parsed.period,
  };
}
