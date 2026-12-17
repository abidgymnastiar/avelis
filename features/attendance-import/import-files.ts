export const acceptedFileTypes = ".xls,.xlsx,.csv";
export const maxFileSize = 10 * 1024 * 1024;

type Preview = {
  sheet: string;
  headers: string[];
  rows: string[][];
  count: number;
};

export type ImportRecord = Preview & {
  id: string;
  name: string;
  importedAt: string;
  file?: File;
};

const sampleColumns = ["NIK", "Tanggal", "Jam", "Keterangan"];

function sampleRow(date: string, index: number) {
  const employee = String(index % 156 + 1).padStart(3, "0");
  const hour = index % 2 === 0 ? "08" : "17";
  const minute = String(index % 60).padStart(2, "0");
  return [`AVL-${employee}`, date, `${hour}:${minute}`, hour === "08" ? "Masuk" : "Pulang"];
}

export const sampleImports: ImportRecord[] = [
  { date: "16", time: "09:24", count: 3482 },
  { date: "15", time: "09:18", count: 3479 },
  { date: "14", time: "09:20", count: 3476 },
  { date: "13", time: "09:15", count: 3471 },
].map(({ date, time, count }) => ({
  id: `sample-${date}`,
  name: `Absensi_FaceID_${date}-11-2026.xlsx`,
  importedAt: `2026-11-${date}T${time}:00+07:00`,
  sheet: "Absensi",
  headers: sampleColumns,
  rows: Array.from({ length: 5 }, (_, index) => sampleRow(`${date}/11/2026`, index)),
  count,
}));

export async function previewFile(file: File): Promise<Preview | null> {
  const [{ read, utils }, contents] = await Promise.all([import("xlsx"), file.arrayBuffer()]);
  const workbook = read(contents, { type: "array", sheets: 0, raw: true, cellFormula: false, cellHTML: false });
  const name = workbook.SheetNames[0];
  const sheet = workbook.Sheets[name];
  const rowNumbers = new Set<number>();
  const columnNumbers = new Set<number>();

  if (sheet) {
    for (const [address, cell] of Object.entries(sheet)) {
      if (address.startsWith("!") || cell.v == null || String(cell.v).trim() === "") continue;
      const { r, c } = utils.decode_cell(address);
      rowNumbers.add(r);
      columnNumbers.add(c);
    }
  }

  if (rowNumbers.size < 2) return null;

  const columns = [...columnNumbers].sort((a, b) => a - b).slice(0, 6);
  const preview = [...rowNumbers].sort((a, b) => a - b).slice(0, 6).map((row) =>
    columns.map((column) => {
      const cell = sheet[utils.encode_cell({ r: row, c: column })];
      return String(cell?.w ?? cell?.v ?? "");
    }),
  );
  const [headerRow, ...rows] = preview;
  return {
    sheet: name,
    headers: headerRow.map((header, index) => header.trim() || `Kolom ${utils.encode_col(columns[index])}`),
    rows,
    count: rowNumbers.size - 1,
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
