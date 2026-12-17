import { ArrowRight, Building2, CirclePlay, ClipboardList, Clock, Radio, SquarePen, Upload, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { navigationItems } from "@/components/workspace/navigation";
import { activities, attendanceCategories, formatPercent, percentage, totalAttendance, type UnitAttendance } from "../dashboard-data";
import styles from "../dashboard.module.css";

const actionTones: Record<string, string> = {
  "import-face-id": "blue",
  "rekap-absensi": "green",
  "koreksi-absensi": "violet",
  "izin-lembur": "orange",
  "proses-penggajian": "blue",
  laporan: "violet",
};

const activityIcons = {
  import: Upload,
  payroll: CirclePlay,
  correction: SquarePen,
  recap: ClipboardList,
  leave: Clock,
};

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
  const visibleActivities = expanded ? activities : activities.slice(0, 3);

  return (
    <section id="aktivitas" className={styles.panel} aria-labelledby="recent-activity">
      <div className={styles.panelHeader}>
        <h2 id="recent-activity"><Radio aria-hidden="true" /> Aktivitas Terbaru</h2>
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
                {"detail" in activity && <p>{activity.detail}</p>}
              </div>
              <span className={styles.activityTime}>{activity.time}</span>
            </li>
          );
        })}
      </ul>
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
      <div className={styles.tableScroll} tabIndex={0} role="region" aria-labelledby="unit-recap">
        <table className={styles.table}>
          <caption className={styles.srOnly}>Rekap absensi {period}</caption>
          <thead>
            <tr>
              <th scope="col">No</th>
              <th scope="col">Unit Kerja</th>
              <th scope="col">Total Karyawan</th>
              {attendanceCategories.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}
            </tr>
          </thead>
          <tbody id="recap-rows">
            {visibleUnits.map(({ name, employees, attendance }, index) => {
              const total = totalAttendance(attendance);
              return (
                <tr key={name}>
                  <td>{index + 1}</td>
                  <th scope="row">{name}</th>
                  <td>{employees}</td>
                  {attendanceCategories.map(({ key }) => (
                    <td key={key}><strong>{formatPercent(percentage(attendance[key], total))}</strong> <span>({attendance[key]} hari)</span></td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
