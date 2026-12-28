import { Prisma } from "@/src/generated/prisma/client";

const dayMilliseconds = 24 * 60 * 60 * 1000;
const jakartaOffset = 7 * 60 * 60 * 1000;

const scanSelect = {
  id: true, employeeId: true, departmentId: true, scannedAt: true, io: true, attendanceId: true,
  attendanceImport: { select: { periodId: true } },
} satisfies Prisma.AttendanceScanSelect;

type Scan = Prisma.AttendanceScanGetPayload<{ select: typeof scanSelect }>;
type Session = { start: Scan | null; end: Scan | null; scans: Scan[] };
type Period = { id: string; startDate: Date; endDate: Date };

function localDate(scan: Scan) {
  return new Date(scan.scannedAt.valueOf() + jakartaOffset).toISOString().slice(0, 10);
}

function withinShift(start: Scan, end: Scan) {
  const elapsed = end.scannedAt.valueOf() - start.scannedAt.valueOf();
  return elapsed > 0 && elapsed <= dayMilliseconds;
}

function pairScans(scans: Scan[]) {
  const sessions: Session[] = [];
  let open: Session | undefined;

  for (const scan of scans) {
    if (scan.io === 1) {
      if (open?.start && localDate(open.start) === localDate(scan)) {
        open.scans.push(scan);
        continue;
      }
      if (open) sessions.push(open);
      open = { start: scan, end: null, scans: [scan] };
      continue;
    }
    if (scan.io !== 2) continue;

    if (open?.start && withinShift(open.start, scan)) {
      open.end = scan;
      open.scans.push(scan);
      sessions.push(open);
      open = undefined;
      continue;
    }
    if (open) {
      sessions.push(open);
      open = undefined;
    }
    const previous = sessions.at(-1);
    if (previous?.end && localDate(previous.end) === localDate(scan) && (!previous.start || withinShift(previous.start, scan))) {
      previous.end = scan;
      previous.scans.push(scan);
    } else {
      sessions.push({ start: null, end: scan, scans: [scan] });
    }
  }
  if (open) sessions.push(open);
  return sessions;
}

function periodFor(date: string, anchor: Scan, periods: Period[]) {
  const workDate = new Date(`${date}T00:00:00.000Z`);
  const containsDate = (period: Period) => period.startDate <= workDate && workDate <= period.endDate;
  return periods.find((period) => period.id === anchor.attendanceImport.periodId && containsDate(period))?.id
    ?? periods.find(containsDate)?.id
    ?? anchor.attendanceImport.periodId;
}

function dailyAttendance(scans: Scan[], periods: Period[]) {
  const byDate = new Map<string, Session[]>();
  for (const session of pairScans(scans)) {
    const date = localDate((session.start ?? session.end)!);
    const list = byDate.get(date) ?? [];
    list.push(session);
    byDate.set(date, list);
  }
  return [...byDate].map(([date, sessions]) => {
    const start = sessions.find((session) => session.start)?.start ?? null;
    const end = sessions.at(-1)?.end ?? null;
    const anchor = (start ?? sessions[0].end)!;
    const links = sessions.flatMap((session) => session.scans);
    return {
      key: `${anchor.employeeId}/${date}`,
      links,
      data: {
        employeeId: anchor.employeeId,
        periodId: periodFor(date, anchor, periods),
        workDate: new Date(`${date}T00:00:00.000Z`),
        departmentId: anchor.departmentId,
        checkInScanId: start?.id ?? null,
        checkOutScanId: end?.id ?? null,
        needsCorrection: sessions.some((session) => !session.start || !session.end) || !start || !end || !withinShift(start, end),
        active: true,
      },
    };
  });
}

function keyFor(item: { employeeId: string; workDate: Date }) {
  return `${item.employeeId}/${item.workDate.toISOString().slice(0, 10)}`;
}

export async function syncAttendanceForEmployees(tx: Prisma.TransactionClient, employeeIds: string[]) {
  const ids = [...new Set(employeeIds)].sort();
  if (!ids.length) return;

  // Serialize recalculation for employees whose scans may be imported concurrently.
  for (let offset = 0; offset < ids.length; offset += 1000) {
    await tx.$queryRaw`SELECT id FROM "Employee" WHERE id IN (${Prisma.join(ids.slice(offset, offset + 1000))}) ORDER BY id FOR NO KEY UPDATE`;
  }

  const periods = await tx.attendancePeriod.findMany({ select: { id: true, startDate: true, endDate: true }, orderBy: { startDate: "desc" } });
  const scans = await tx.attendanceScan.findMany({
    where: { employeeId: { in: ids } },
    select: scanSelect,
    orderBy: [{ employeeId: "asc" }, { scannedAt: "asc" }, { io: "asc" }, { id: "asc" }],
  });
  const byEmployee = new Map<string, Scan[]>();
  for (const scan of scans) {
    const list = byEmployee.get(scan.employeeId) ?? [];
    list.push(scan);
    byEmployee.set(scan.employeeId, list);
  }
  const days = [...byEmployee.values()].flatMap((list) => dailyAttendance(list, periods));
  const saved = await tx.attendance.findMany({ where: { employeeId: { in: ids } }, select: {
    id: true, employeeId: true, workDate: true, periodId: true, departmentId: true,
    checkInScanId: true, checkOutScanId: true, needsCorrection: true, active: true,
  } });
  const current = new Map(saved.map((item) => [keyFor(item), item]));
  const newDays = days.filter(({ key }) => !current.has(key));
  if (newDays.length) {
    const created = await tx.attendance.createManyAndReturn({ data: newDays.map(({ data }) => data), select: {
      id: true, employeeId: true, workDate: true, periodId: true, departmentId: true,
      checkInScanId: true, checkOutScanId: true, needsCorrection: true, active: true,
    } });
    for (const day of created) current.set(keyFor(day), day);
  }

  for (const { key, data, links } of days) {
    const item = current.get(key)!;
    if (item.periodId !== data.periodId || item.departmentId !== data.departmentId || item.checkInScanId !== data.checkInScanId
      || item.checkOutScanId !== data.checkOutScanId || item.needsCorrection !== data.needsCorrection || !item.active) {
      await tx.attendance.update({ where: { id: item.id }, data: {
        periodId: data.periodId, departmentId: data.departmentId,
        checkInScanId: data.checkInScanId, checkOutScanId: data.checkOutScanId,
        needsCorrection: data.needsCorrection, active: true,
      } });
    }
    const unlinked = links.filter((scan) => scan.attendanceId !== item.id).map(({ id }) => id);
    if (unlinked.length) await tx.attendanceScan.updateMany({ where: { id: { in: unlinked } }, data: { attendanceId: item.id } });
  }

  // A previously unmatched checkout can move to the prior workday after its check-in is imported.
  const activeKeys = new Set(days.map(({ key }) => key));
  // Only scan-backed shifts can become stale. Manual shifts have no scan IDs.
  const staleIds = saved.filter((item) => item.active && (item.checkInScanId || item.checkOutScanId) && !activeKeys.has(keyFor(item))).map(({ id }) => id);
  if (staleIds.length) {
    await tx.attendance.updateMany({ where: { id: { in: staleIds } }, data: { active: false } });
  }
}
