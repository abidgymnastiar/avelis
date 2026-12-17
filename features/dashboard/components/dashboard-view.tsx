"use client";

import { useState } from "react";
import Image from "next/image";
import { CalendarDays, ChevronDown } from "lucide-react";
import calendar from "@/public/dashboard/attendance-calendar.webp";
import { dashboardPeriods } from "../dashboard-data";
import { AttendanceOverview } from "./attendance-overview";
import { QuickActions, RecentActivity, UnitRecap } from "./dashboard-panels";
import styles from "../dashboard.module.css";

export function DashboardView() {
  const [periodId, setPeriodId] = useState(dashboardPeriods[0].id);
  const period = dashboardPeriods.find(({ id }) => id === periodId) ?? dashboardPeriods[0];

  return (
    <div className={styles.dashboard}>
      <section className={styles.hero} aria-labelledby="dashboard-welcome">
        <div className={styles.welcome}>
          <h1 id="dashboard-welcome">Selamat Datang, Admin! <span aria-hidden="true">👋</span></h1>
          <p>Kelola data absensi dan penggajian karyawan dengan mudah dan terintegrasi.</p>
        </div>
        <Image className={styles.calendarArt} src={calendar} alt="" sizes="170px" loading="eager" />
        <div className={styles.period}>
          <label htmlFor="dashboard-period">Periode</label>
          <div className={styles.periodControl}>
            <CalendarDays aria-hidden="true" />
            <select id="dashboard-period" value={periodId} onChange={(event) => setPeriodId(event.target.value)}>
              {dashboardPeriods.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </div>
        </div>
      </section>
      <AttendanceOverview units={period.units} trend={period.trend} />
      <div className={styles.operationsGrid}>
        <QuickActions />
        <RecentActivity />
      </div>
      <UnitRecap units={period.units} period={period.label} />
    </div>
  );
}
