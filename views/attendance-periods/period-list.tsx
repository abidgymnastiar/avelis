"use client";

import { Upload } from "lucide-react";
import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import type { AttendancePeriod } from "@/views/attendance-import/import-files";
import styles from "./period-list.module.css";

type PeriodRow = AttendancePeriod & {
  dayCount: number;
  importCount: number;
};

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

export function PeriodList({ rows }: { rows: PeriodRow[] }) {
  return (
    <DataTable
      label="Daftar Periode"
      title="Daftar Periode"
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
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
      pageSize={10}
      emptyMessage="Belum ada periode absensi. Tambahkan periode melalui import data Face ID."
    />
  );
}
