import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { PeriodList } from "@/views/attendance-periods/period-list";
import styles from "@/views/attendance-periods/period-list.module.css";

export const metadata: Metadata = { title: "Master Periode | Avelis" };

async function PeriodContent() {
  await connection();
  if (!(await auth())?.user) redirect("/login");

  const periods = await prisma.attendancePeriod.findMany({
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      _count: { select: { imports: true, attendances: true } },
    },
    orderBy: [{ startDate: "desc" }, { endDate: "desc" }],
  });

  return <PeriodList rows={periods.map((period) => ({
    id: period.id,
    name: period.name,
    startDate: period.startDate.toISOString().slice(0, 10),
    endDate: period.endDate.toISOString().slice(0, 10),
    dayCount: (period.endDate.getTime() - period.startDate.getTime()) / 86_400_000 + 1,
    importCount: period._count.imports,
    attendanceCount: period._count.attendances,
  }))} />;
}

export default function PeriodPage() {
  return (
    <section className={styles.page}>
      <header className={styles.pageHeading}>
        <h1>Master Periode</h1>
        <p>Daftar periode absensi yang tersimpan dari import data Face ID.</p>
      </header>
      <Suspense fallback={<p className={styles.loading} role="status">Memuat periode...</p>}>
        <PeriodContent />
      </Suspense>
    </section>
  );
}
