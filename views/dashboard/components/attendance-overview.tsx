import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowUp, CalendarCheck, CalendarClock, CalendarX, Ellipsis, Minus, Users } from "lucide-react";
import { attendanceCategories, formatPercent, percentage, type DashboardPeriod } from "../dashboard-data";
import styles from "../dashboard.module.css";

const trendMetrics = [
  { key: "present", label: "Kehadiran" },
  { key: "leave", label: "Izin" },
  { key: "sick", label: "Sakit" },
  { key: "absent", label: "Tanpa Keterangan", shortLabel: "Tanpa Ket." },
] as const;

const cardMetrics = [
  { key: "present", label: "Kehadiran", tone: "green", icon: CalendarCheck },
  { key: "leave", label: "Izin", tone: "orange", icon: CalendarClock },
  { key: "absent", label: "Tanpa Keterangan", tone: "red", icon: CalendarX },
] as const;

const deltaFormat = new Intl.NumberFormat("id-ID", {
  signDisplay: "exceptZero",
  maximumFractionDigits: 1,
});

type TrendMetric = (typeof trendMetrics)[number]["key"];

function rate(period: DashboardPeriod, metric: TrendMetric) {
  const count = metric === "sick"
    ? period.attendance.sickWithoutNote + period.attendance.sickWithNote
    : period.attendance[metric];

  return percentage(count, period.totalDays);
}

export function AttendanceOverview({ period, history }: { period: DashboardPeriod; history: DashboardPeriod[] }) {
  const [metric, setMetric] = useState<TrendMetric>("present");
  const previousPeriod = history.at(-2);
  const stats = attendanceCategories.map((category) => ({
    ...category,
    count: period.attendance[category.key],
    percentage: percentage(period.attendance[category.key], period.totalDays),
  }));
  const trendLabel = trendMetrics.find(({ key }) => key === metric)?.label ?? "Kehadiran";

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
        <SummaryCard
          label="Total Karyawan"
          value={String(period.employees)}
          tone="blue"
          icon={<Users />}
          change={previousPeriod ? percentage(period.employees - previousPeriod.employees, previousPeriod.employees) : undefined}
          changeUnit="%"
        />
        {cardMetrics.map(({ key, label, tone, icon: Icon }) => {
          const value = rate(period, key);
          return (
            <SummaryCard
              key={key}
              label={label}
              value={formatPercent(value)}
              detail={`(${period.attendance[key]} hari)`}
              tone={tone}
              icon={<Icon />}
              change={previousPeriod ? value - rate(previousPeriod, key) : undefined}
              changeUnit=" pp"
            />
          );
        })}
      </section>
      <div className={styles.chartGrid}>
        <section className={styles.panel} aria-labelledby="attendance-trend">
          <div className={`${styles.panelHeader} ${styles.trendHeader}`}>
            <h2 id="attendance-trend">Tren Kehadiran Karyawan</h2>
            <div className={styles.trendFilters} role="group" aria-label="Kategori tren kehadiran">
              {trendMetrics.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={metric === option.key}
                  aria-label={"shortLabel" in option ? option.label : undefined}
                  onClick={() => setMetric(option.key)}
                >
                  {"shortLabel" in option ? option.shortLabel : option.label}
                </button>
              ))}
            </div>
          </div>
          <TrendChart history={history} metric={metric} label={trendLabel} />
        </section>
        <section className={styles.panel} aria-labelledby="attendance-composition">
          <div className={styles.panelHeader}>
            <div className={styles.compositionHeading}>
              <h2 id="attendance-composition">Komposisi Kehadiran</h2>
              <p>{period.label}</p>
            </div>
            <details className={styles.chartDetails}>
              <summary aria-label="Detail komposisi"><Ellipsis aria-hidden="true" /></summary>
              <div><p>{period.totalDays} hari kerja tercatat pada periode ini.</p></div>
            </details>
          </div>
          <div className={styles.composition}>
            <div
              className={styles.donut}
              style={{ "--segments": segments.join(", ") || "#ebf0fa 0% 100%" } as CSSProperties}
              aria-hidden="true"
            >
              <div className={styles.donutCenter}>
                <strong>{period.totalDays}</strong>
                <span>Total Hari</span>
              </div>
            </div>
            <dl className={styles.legend}>
              {stats.map((stat) => (
                <div key={stat.key}>
                  <dt><span style={{ backgroundColor: stat.color }} />{stat.label}</dt>
                  <dd>{formatPercent(stat.percentage)} <span>({stat.count} hari)</span></dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </>
  );
}

function SummaryCard({ label, value, detail, tone, icon, change, changeUnit }: {
  label: string;
  value: string;
  detail?: string;
  tone: string;
  icon: ReactNode;
  change?: number;
  changeUnit: "%" | " pp";
}) {
  const delta = change === undefined ? undefined : Math.round(change * 10) / 10;
  const ChangeIcon = delta === undefined || delta === 0 ? Minus : delta > 0 ? ArrowUp : ArrowDown;

  return (
    <div className={styles.summaryCard} data-tone={tone}>
      <span className={styles.summaryIcon} aria-hidden="true">{icon}</span>
      <dl>
        <dt>{label}</dt>
        <dd><strong>{value}</strong>{detail && <span>{detail}</span>}</dd>
        <dd className={styles.comparison}>
          {delta === undefined ? "Periode pertama" : (
            <>
              <span className={styles.changeBadge} title={changeUnit === " pp" ? "Perubahan dalam poin persentase" : undefined}>
                <ChangeIcon aria-hidden="true" />
                {deltaFormat.format(delta)}{changeUnit}
              </span>
              <span>vs bulan lalu</span>
            </>
          )}
        </dd>
      </dl>
    </div>
  );
}

function TrendChart({ history, metric, label }: { history: DashboardPeriod[]; metric: TrendMetric; label: string }) {
  const gradientId = useId();
  const values = history.map((period) => rate(period, metric));
  const minimum = metric === "present" ? Math.min(80, Math.floor(Math.min(...values) / 20) * 20) : 0;
  const maximum = metric === "present" ? 100 : Math.max(4, Math.ceil(Math.max(...values) / 4) * 4);
  const range = maximum - minimum;
  const ticks = Array.from({ length: 5 }, (_, index) => maximum - index * range / 4);
  const points = history.map(({ id, month, label: fullLabel }, index) => ({
    id,
    month,
    fullLabel,
    value: values[index],
    x: (index + 0.5) / history.length * 100,
    y: (maximum - values[index]) / range * 100,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = `${points[0].x},100 ${line} ${points.at(-1)?.x},100`;

  return (
    <figure className={styles.trend} aria-label={`Tren ${label} per bulan`}>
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
              <stop stopColor="#1689ea" stopOpacity=".25" />
              <stop offset="1" stopColor="#1689ea" stopOpacity=".045" />
            </linearGradient>
          </defs>
          <polygon points={area} fill={`url(#${gradientId})`} />
          <polyline points={line} fill="none" stroke="var(--chart-blue)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <ol className={styles.points}>
          {points.map(({ id, value, month, fullLabel, x, y }) => (
            <li key={id} style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}>
              <span className={styles.pointMonth} aria-hidden="true">{month}</span>
              <span className={styles.srOnly}>{fullLabel} </span>
              <strong className={styles.pointValue}>{formatPercent(value)}</strong>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
