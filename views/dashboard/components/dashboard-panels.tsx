import { ArrowRight, Building2, Check, CircleCheck, ClipboardList, Clock, Eye, SquarePen, Upload, Wallet, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { navigationItems } from "@/components/workspace/navigation";
import { activities, attendanceCategories, formatPercent, payrollPreview, percentage, totalAttendance, type UnitAttendance } from "../dashboard-data";
import styles from "../dashboard.module.css";

const actionTones: Record<string, string> = {
  "import-face-id": "blue",
  "attendance-recap": "green",
  "attendance-correction": "violet",
  "leave-and-overtime": "orange",
  "proses-penggajian": "blue",
  laporan: "violet",
};

const activityIcons = {
  import: Upload,
  payroll: Wallet,
  correction: SquarePen,
  recap: ClipboardList,
  leave: Clock,
};

const recapColumns: DataTableColumn<UnitAttendance>[] = [
  { id: "number", header: "No", cell: (_, index) => index + 1 },
  { id: "name", header: "Unit Kerja", rowHeader: true, cell: (row) => row.name },
  { id: "employees", header: "Total Karyawan", align: "center", cell: (row) => row.employees },
  ...attendanceCategories.map(({ key, label }): DataTableColumn<UnitAttendance> => ({
    id: key,
    header: label,
    cell: ({ attendance }) => (
      <><strong>{formatPercent(percentage(attendance[key], totalAttendance(attendance)))}</strong> <span>({attendance[key]} hari)</span></>
    ),
  })),
];

export function QuickActions() {
  return (
    <section className={styles.panel} aria-labelledby="quick-actions">
      <div className={styles.panelHeader}>
        <h2 id="quick-actions"><Zap aria-hidden="true" /> Aksi Cepat</h2>
      </div>
      <div className={styles.actions}>
        {navigationItems.filter((item) => item.slug in actionTones).map(({ slug, href, label, icon: Icon }) => (
          <Link className={styles.action} key={slug} href={href} data-tone={actionTones[slug]} prefetch={false}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function RecentActivity() {
  const [expanded, setExpanded] = useState(false);
  const visibleActivities = expanded ? activities : activities.slice(0, 4);

  return (
    <section id="aktivitas" className={styles.panel} aria-labelledby="recent-activity">
      <div className={styles.panelHeader}>
        <h2 id="recent-activity">Aktivitas Terbaru</h2>
        <button type="button" className={styles.textAction} aria-expanded={expanded} aria-controls="activity-list" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Ringkas" : "Lihat Semua"} <ArrowRight aria-hidden="true" />
        </button>
      </div>
      <ul className={styles.activityList} id="activity-list">
        {visibleActivities.map((activity) => {
          const Icon = activityIcons[activity.icon];
          return (
            <li key={activity.title}>
              <span className={styles.activityIcon} data-tone={activity.tone}><Icon aria-hidden="true" /></span>
              <div>
                <strong>{activity.title}</strong>
                <p>{activity.detail}</p>
              </div>
              <span className={styles.activityTime}>{activity.time}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PayrollStatus() {
  const [expanded, setExpanded] = useState(false);
  const { period, steps } = payrollPreview;

  return (
    <section className={styles.panel} aria-labelledby="payroll-status">
      <div className={styles.payrollHeading}>
        <span className={styles.payrollIcon} data-tone="violet"><Wallet aria-hidden="true" /></span>
        <div>
          <h2 id="payroll-status">Status Penggajian</h2>
          <p>Periode {period}</p>
        </div>
      </div>
      <ol className={styles.payrollSteps} aria-label="Tahapan penggajian yang selesai">
        {steps.map(({ label }) => (
          <li key={label}>
            <span><Check aria-hidden="true" /></span>
            {label}
          </li>
        ))}
      </ol>
      <div className={styles.payrollNotice}>
        <CircleCheck aria-hidden="true" />
        <div>
          <strong>Penggajian periode {period} telah selesai.</strong>
          <p>Slip gaji siap diakses oleh karyawan.</p>
        </div>
        <button type="button" aria-expanded={expanded} aria-controls="payroll-details" onClick={() => setExpanded(!expanded)}>
          <Eye aria-hidden="true" /> {expanded ? "Tutup Detail" : "Lihat Detail"}
        </button>
      </div>
      <ol className={styles.payrollDetails} id="payroll-details" hidden={!expanded}>
        {steps.map(({ label, detail }) => <li key={label}><strong>{label}</strong><p>{detail}</p></li>)}
      </ol>
    </section>
  );
}

export function UnitRecap({ units, period }: { units: UnitAttendance[]; period: string }) {
  const [expanded, setExpanded] = useState(false);
  const visibleUnits = expanded ? units : units.slice(0, 2);

  return (
    <section id="rekap-absensi" className={styles.panel} aria-labelledby="unit-recap">
      <div className={styles.panelHeader}>
        <h2 id="unit-recap"><Building2 aria-hidden="true" /> Rekap Absensi Per Unit Kerja</h2>
        <button type="button" className={styles.textAction} aria-expanded={expanded} aria-controls="recap-rows" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Ringkas" : "Lihat Detail"} <ArrowRight aria-hidden="true" />
        </button>
      </div>
      <div id="recap-rows" className={styles.recapTable}>
        <DataTable
          label={`Rekap absensi ${period}`}
          rows={visibleUnits}
          columns={recapColumns}
          getRowId={(row) => row.name}
        />
      </div>
    </section>
  );
}
