import type { CSSProperties, ReactNode } from "react";
import { useId } from "react";
import { CalendarCheck, CalendarDays, Check, Ellipsis, Plus, TrendingUp, Users, X } from "lucide-react";
import { attendanceCategories, formatPercent, percentage, type UnitAttendance } from "../dashboard-data";
import styles from "../dashboard.module.css";

const summaryIcons = {
  present: Check,
  leave: CalendarDays,
  sickWithoutNote: Plus,
  sickWithNote: Plus,
  absent: X,
};

export function AttendanceOverview({ units, trend }: { units: UnitAttendance[]; trend: number[] }) {
  const counts = attendanceCategories.map((category) => ({
    ...category,
    count: units.reduce((sum, unit) => sum + unit.attendance[category.key], 0),
  }));
  const total = counts.reduce((sum, category) => sum + category.count, 0);
  const stats = counts.map((category) => ({ ...category, percentage: percentage(category.count, total) }));
  const employees = units.reduce((sum, unit) => sum + unit.employees, 0);

  const segments = [];
  let start = 0;
  for (const stat of stats.filter((stat) => stat.count > 0)) {
    const end = start + stat.percentage;
    segments.push(`${stat.color} ${start}% ${end}%`);
    start = end;
  }

  return (
    <>
      <section className={styles.summary} aria-label="Ringkasan absensi">
        <SummaryCard label="Total Karyawan" value={String(employees)} detail="Orang" tone="blue" icon={<Users />} />
        {stats.map((stat) => {
          const Icon = summaryIcons[stat.key];
          return (
            <SummaryCard
              key={stat.key}
              label={stat.label}
              value={formatPercent(stat.percentage)}
              detail={`(${stat.count} hari)`}
              tone={stat.key === "present" ? "green" : stat.tone}
              icon={<Icon />}
            />
          );
        })}
      </section>
      <div className={styles.chartGrid}>
        <section className={styles.panel} aria-labelledby="attendance-composition">
          <div className={styles.panelHeader}>
            <h2 id="attendance-composition"><CalendarCheck aria-hidden="true" /> Komposisi Kehadiran</h2>
            <ChartDetails label="Detail komposisi">
              <p>Total {total} hari tercatat pada periode ini.</p>
            </ChartDetails>
          </div>
          <div className={styles.composition}>
            <div
              className={styles.donut}
              style={{ "--segments": segments.join(", ") || "#ebf0fa 0% 100%" } as CSSProperties}
              aria-hidden="true"
            >
              <div className={styles.donutCenter}>
                <strong>{formatPercent(stats[0].percentage)}</strong>
                <span>Hadir</span>
              </div>
            </div>
            <dl className={styles.legend}>
              {stats.map((stat) => (
                <div key={stat.key}>
                  <dt><span style={{ backgroundColor: stat.color }} />{stat.label}</dt>
                  <dd><strong>{formatPercent(stat.percentage)}</strong> <span>({stat.count} hari)</span></dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <section className={styles.panel} aria-labelledby="attendance-trend">
          <div className={styles.panelHeader}>
            <h2 id="attendance-trend"><TrendingUp aria-hidden="true" /> Tren Kehadiran Periode</h2>
            <ChartDetails label="Detail tren">
              <p>Persentase kehadiran setiap minggu dalam periode yang dipilih.</p>
            </ChartDetails>
          </div>
          <TrendChart trend={trend} />
        </section>
      </div>
    </>
  );
}

function SummaryCard({ label, value, detail, tone, icon }: {
  label: string;
  value: string;
  detail: string;
  tone: string;
  icon: ReactNode;
}) {
  const [title, qualifier] = label.split(" (");
  return (
    <div className={styles.summaryCard} data-tone={tone}>
      <span className={styles.summaryIcon} aria-hidden="true">{icon}</span>
      <dl>
        <dt>{title}{qualifier && <span> ({qualifier}</span>}</dt>
        <dd><strong>{value}</strong><span>{detail}</span></dd>
      </dl>
    </div>
  );
}

function ChartDetails({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className={styles.chartDetails}>
      <summary aria-label={label}><Ellipsis aria-hidden="true" /></summary>
      <div>{children}</div>
    </details>
  );
}

function TrendChart({ trend }: { trend: number[] }) {
  const gradientId = useId();
  const ticks = [100, 90, 80, 70, 60];
  const points = trend.map((value, index) => ({
    value,
    week: index + 1,
    x: (index + 0.5) / trend.length * 100,
    y: (100 - value) / 40 * 100,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = `${points[0].x},100 ${line} ${points.at(-1)?.x},100`;

  return (
    <figure className={styles.trend}>
      <figcaption className={styles.srOnly}>Persentase kehadiran per minggu</figcaption>
      <div className={styles.ticks} aria-hidden="true">
        {ticks.map((tick) => <span key={tick}>{tick}%</span>)}
      </div>
      <div className={styles.plot}>
        <div className={styles.gridLines} aria-hidden="true">
          {ticks.map((tick) => <span key={tick} />)}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop stopColor="#178cf3" stopOpacity=".36" />
              <stop offset="1" stopColor="#178cf3" stopOpacity=".06" />
            </linearGradient>
          </defs>
          <polygon points={area} fill={`url(#${gradientId})`} />
          <polyline points={line} fill="none" stroke="#0876e8" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <ol className={styles.points}>
          {points.map(({ value, week, x, y }) => (
            <li key={week} style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}>
              <span className={styles.pointWeek}>Minggu {week}</span>
              <strong className={styles.pointValue}>{formatPercent(value)}</strong>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
