import { prisma } from "@/lib/prisma";
import { Prisma } from "@/src/generated/prisma/client";
import { syncAttendanceForEmployees } from "@/lib/attendance-recap/sync";
import type { AttendancePeriod, ImportHistory, ImportRecord } from "@/views/attendance-import/import-files";
import { ImportError, previewData, type ParsedImport, type ParsedScan } from "./parse-file";

const periodSelect = { id: true, name: true, startDate: true, endDate: true } satisfies Prisma.AttendancePeriodSelect;
const recordSelect = {
  id: true, fileName: true, importedAt: true, sheet: true, headers: true, previewRows: true,
  totalRows: true, importedRows: true, duplicateRows: true, invalidRows: true,
  period: { select: periodSelect },
} satisfies Prisma.AttendanceImportSelect;

type StoredPeriod = Prisma.AttendancePeriodGetPayload<{ select: typeof periodSelect }>;
type StoredRecord = Prisma.AttendanceImportGetPayload<{ select: typeof recordSelect }>;
type Database = Pick<Prisma.TransactionClient, "attendanceScan">;

function serializePeriod(period: StoredPeriod): AttendancePeriod {
  return {
    id: period.id,
    name: period.name,
    startDate: period.startDate.toISOString().slice(0, 10),
    endDate: period.endDate.toISOString().slice(0, 10),
  };
}

function serializeRecord(record: StoredRecord): ImportRecord {
  return {
    id: record.id,
    name: record.fileName,
    importedAt: record.importedAt.toISOString(),
    period: serializePeriod(record.period),
    sheet: record.sheet,
    headers: record.headers,
    rows: record.previewRows as string[][],
    count: record.importedRows,
    totalCount: record.totalRows,
    duplicateCount: record.duplicateRows,
    invalidCount: record.invalidRows,
  };
}

export async function getImportHistory(): Promise<ImportHistory> {
  const [records, periods] = await Promise.all([
    prisma.attendanceImport.findMany({ select: recordSelect, orderBy: { importedAt: "desc" } }),
    prisma.attendancePeriod.findMany({ select: periodSelect, orderBy: { startDate: "desc" } }),
  ]);
  return { records: records.map(serializeRecord), periods: periods.map(serializePeriod) };
}

function validScans(parsed: ParsedImport) {
  return parsed.rows.flatMap(({ scan, issue }) => scan && !issue ? [scan] : []);
}

async function existingScanKeys(database: Database, scans: ParsedScan[]) {
  const existing = new Set<string>();
  for (let offset = 0; offset < scans.length; offset += 1000) {
    const keys = scans.slice(offset, offset + 1000).map(({ key }) => key);
    const matches = await database.attendanceScan.findMany({ where: { scanKey: { in: keys } }, select: { scanKey: true } });
    for (const match of matches) existing.add(match.scanKey);
  }
  return existing;
}

export async function reviewImport(parsed: ParsedImport) {
  return previewData(parsed, await existingScanKeys(prisma, validScans(parsed)));
}

function readPeriodDate(form: FormData, field: string) {
  const value = form.get(field);
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ImportError("Tanggal mulai dan tanggal akhir periode wajib diisi.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
    throw new ImportError("Tanggal periode tidak valid.");
  }
  return date;
}

function periodInput(form: FormData) {
  const id = form.get("periodId");
  if (typeof id === "string" && id) return { id };
  const name = form.get("periodName");
  if (typeof name !== "string" || !name.trim()) throw new ImportError("Nama periode wajib diisi.");
  const startDate = readPeriodDate(form, "startDate");
  const endDate = readPeriodDate(form, "endDate");
  if (startDate > endDate) throw new ImportError("Tanggal akhir harus sama dengan atau setelah tanggal mulai.");
  return { name: name.trim(), startDate, endDate };
}

async function resolvePeriod(tx: Prisma.TransactionClient, input: ReturnType<typeof periodInput>) {
  if (input.id) {
    const period = await tx.attendancePeriod.findUnique({ where: { id: input.id }, select: periodSelect });
    if (!period) throw new ImportError("Periode yang dipilih tidak ditemukan.");
    return period;
  }
  if (!input.name || !input.startDate || !input.endDate) throw new ImportError("Lengkapi data periode.");
  const { name, startDate, endDate } = input;
  await tx.attendancePeriod.createMany({ data: [{ name, startDate, endDate }], skipDuplicates: true });
  return tx.attendancePeriod.findUniqueOrThrow({ where: { startDate_endDate: { startDate, endDate } }, select: periodSelect });
}

function uniqueBy<T>(items: T[], keyFor: (item: T) => string) {
  const unique = new Map<string, T>();
  for (const item of items) {
    const key = keyFor(item);
    if (!unique.has(key)) unique.set(key, item);
  }
  return [...unique.values()];
}

function departmentKey(workUnitId: string, name: string) {
  return JSON.stringify([workUnitId, name]);
}

async function ensureMasterData(tx: Prisma.TransactionClient, scans: ParsedScan[]) {
  const unitNames = [...new Set(scans.map(({ workUnit }) => workUnit))].sort();
  await tx.workUnit.createMany({ data: unitNames.map((name) => ({ name })), skipDuplicates: true });
  const units = await tx.workUnit.findMany({ where: { name: { in: unitNames } }, select: { id: true, name: true } });
  const unitIds = new Map(units.map(({ id, name }) => [name, id]));

  const departmentInputs = uniqueBy(scans.map((scan) => ({
    name: scan.department,
    sourceName: scan.department,
    workUnitId: unitIds.get(scan.workUnit)!,
  })), (item) => departmentKey(item.workUnitId, item.sourceName));
  await tx.department.createMany({ data: departmentInputs, skipDuplicates: true });
  const departments = await tx.department.findMany({
    where: { workUnitId: { in: units.map(({ id }) => id) }, sourceName: { in: departmentInputs.map(({ sourceName }) => sourceName) } },
    select: { id: true, sourceName: true, workUnitId: true },
  });
  const departmentIds = new Map(departments.map((item) => [departmentKey(item.workUnitId, item.sourceName), item.id]));
  const departmentIdFor = (scan: ParsedScan) => departmentIds.get(departmentKey(unitIds.get(scan.workUnit)!, scan.department))!;

  const employees = uniqueBy(scans, ({ nip }) => nip).map((scan) => ({
    nip: scan.nip,
    name: scan.employeeName,
    position: scan.position,
    departmentId: departmentIdFor(scan),
  }));
  await tx.employee.createMany({ data: employees, skipDuplicates: true });
  const savedEmployees = await tx.employee.findMany({ where: { nip: { in: employees.map(({ nip }) => nip) } }, select: { id: true, nip: true } });
  const employeeIds = new Map(savedEmployees.map(({ id, nip }) => [nip, id]));

  const devices = uniqueBy(scans, ({ serialNumber }) => serialNumber).map((scan) => ({
    serialNumber: scan.serialNumber,
    name: scan.deviceName,
    workUnitId: unitIds.get(scan.workUnit)!,
  }));
  await tx.device.createMany({ data: devices, skipDuplicates: true });
  const savedDevices = await tx.device.findMany({ where: { serialNumber: { in: devices.map(({ serialNumber }) => serialNumber) } }, select: { id: true, serialNumber: true } });
  const deviceIds = new Map(savedDevices.map(({ id, serialNumber }) => [serialNumber, id]));

  return { employeeIds, departmentIdFor, deviceIds };
}

export async function persistImport(form: FormData, file: File, content: Uint8Array<ArrayBuffer>, parsed: ParsedImport) {
  const input = periodInput(form);
  const scans = validScans(parsed);
  if (!scans.length) throw new ImportError("Tidak ada data absensi valid yang dapat diimpor.");

  const headers = parsed.columns.map(({ label }) => label);
  const previewRows = parsed.rows.slice(0, 5).map(({ values }) => parsed.columns.map(({ index }) => values[index] ?? ""));
  const invalidRows = parsed.rows.filter(({ issue, duplicate }) => issue && !duplicate).length;

  const saved = await prisma.$transaction(async (tx) => {
    const existing = await existingScanKeys(tx, scans);
    const newScans = scans.filter(({ key }) => !existing.has(key));
    if (!newScans.length) throw new ImportError("Semua scan valid sudah pernah diimpor.", 409);

    const period = await resolvePeriod(tx, input);
    const { employeeIds, departmentIdFor, deviceIds } = await ensureMasterData(tx, newScans);
    const record = await tx.attendanceImport.create({
      data: {
        fileName: file.name, fileContent: content, sheet: parsed.sheet, headers, previewRows,
        totalRows: parsed.rows.length, importedRows: 0, duplicateRows: 0, invalidRows, periodId: period.id,
      },
      select: { id: true },
    });

    let importedRows = 0;
    for (let offset = 0; offset < newScans.length; offset += 1000) {
      const result = await tx.attendanceScan.createMany({
        data: newScans.slice(offset, offset + 1000).map((scan) => ({
          scanKey: scan.key,
          employeeId: employeeIds.get(scan.nip)!,
          departmentId: departmentIdFor(scan),
          deviceId: deviceIds.get(scan.serialNumber)!,
          importId: record.id,
          scannedAt: new Date(scan.scannedAt),
          pin: scan.pin,
          verification: scan.verification,
          io: scan.io,
          workcode: scan.workcode,
          rawData: scan.rawData,
        })),
        skipDuplicates: true,
      });
      importedRows += result.count;
    }
    if (!importedRows) throw new ImportError("Semua scan valid sudah pernah diimpor.", 409);

    await syncAttendanceForEmployees(tx, [...employeeIds.values()]);

    return tx.attendanceImport.update({
      where: { id: record.id },
      data: { importedRows, duplicateRows: parsed.rows.length - invalidRows - importedRows },
      select: recordSelect,
    });
  }, { timeout: 60_000 });

  return serializeRecord(saved);
}
