"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { dashboardPeriods } from "../dashboard-data";
import { AttendanceOverview } from "./attendance-overview";
import { PayrollStatus, QuickActions, RecentActivity, UnitRecap } from "./dashboard-panels";
import styles from "../dashboard.module.css";

export function DashboardView() {
  const [periodId, setPeriodId] = useState(dashboardPeriods[0].id);
  const periodIndex = Math.max(0, dashboardPeriods.findIndex(({ id }) => id === periodId));
  const period = dashboardPeriods[periodIndex];
  const history = dashboardPeriods.slice(periodIndex, periodIndex + 6).reverse();

  return (
    <div className={styles.dashboard}>
      <header className={styles.pageHeader}>
        <div>
          <h1 id="dashboard-welcome">Dashboard</h1>
          <p>Ringkasan kehadiran dan penggajian karyawan.</p>
        </div>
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
      </header>
      <AttendanceOverview period={period} history={history} />
      <div className={styles.operationsGrid}>
        <RecentActivity />
        <PayrollStatus />
      </div>
      <UnitRecap units={period.units} period={period.label} />
      <QuickActions />
    </div>
  );
}
