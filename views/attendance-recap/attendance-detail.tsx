import { CalendarDays, Check, ChevronDown, Clock, FileText, LogIn, LogOut, Pencil, UserRound, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { duration, formatScan, formatTime, fullDate, localDateTime, type RecapChange, type RecapDepartment, type RecapEmployee, type RecapShift } from "./recap-data";
import styles from "./attendance-recap.module.css";

type AttendanceDetailProps = {
  employee: RecapEmployee;
  date: string;
  shift: RecapShift;
  departments: RecapDepartment[];
  onSave: (change: RecapChange) => Promise<void>;
  onClose: () => void;
};

export function AttendanceDetail({ employee, date, shift, departments, onSave, onClose }: AttendanceDetailProps) {
  const [editing, setEditing] = useState<"department" | "time" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { department, sourceDepartment } = shift;
  const endDate = shift.end ? localDateTime(shift.end).slice(0, 10) : date;

  function edit(target: typeof editing) {
    setEditing(target);
    setError("");
  }

  async function save(change: RecapChange) {
    setSaving(true);
    setError("");
    try {
      await onSave(change);
      edit(null);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Perubahan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  function saveDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const departmentId = new FormData(event.currentTarget).get("department");
    if (typeof departmentId === "string") void save({ action: "department", departmentId });
  }

  function saveCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void save({ action: "correction", start: String(values.get("start")), endDate: String(values.get("endDate")), end: String(values.get("end")) });
  }

  return (
    <>
      <header className={styles.drawerHeading}>
        <div>
          <h2 id="attendance-detail-title">Detail Absensi</h2>
          <p>Informasi kehadiran dari scan Face ID.</p>
        </div>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Tutup detail" disabled={saving}><X size={22} /></button>
      </header>

      <div className={styles.drawerBody}>
        <section className={styles.profile} aria-label="Karyawan">
          <span className={styles.avatar}><UserRound aria-hidden="true" /></span>
          <div>
            <h3>{employee.name}</h3>
            <dl>
              <div><dt>NIP</dt><dd>{employee.nip}</dd></div>
              <div>
                <dt>Bagian</dt>
                <dd className={styles.departmentValue}>
                  <span>{department.name}</span>
                  <button type="button" className={styles.changeDepartment} aria-label="Ubah departemen" aria-expanded={editing === "department"} disabled={saving} onClick={() => edit(editing === "department" ? null : "department")}>
                    <Pencil size={14} aria-hidden="true" /> Ubah
                  </button>
                </dd>
              </div>
              <div><dt>Unit kerja</dt><dd>{department.unit}</dd></div>
              {department.id !== sourceDepartment.id && <div><dt>Bagian asal</dt><dd>{sourceDepartment.name}</dd></div>}
            </dl>
          </div>
        </section>

        <div className={styles.dateCard}>
          <strong><CalendarDays size={18} aria-hidden="true" /> {fullDate.format(new Date(date))}</strong>
          <span className={styles.badge} data-tone={shift.needsCorrection ? "amber" : "green"}>
            {!shift.needsCorrection && <Check size={15} aria-hidden="true" />}
            {shift.needsCorrection ? "Perlu koreksi" : shift.corrected ? "Dikoreksi" : "Terverifikasi"}
          </span>
        </div>

        {editing === "department" && (
          <form className={styles.correction} onSubmit={saveDepartment}>
            <h3>Ubah Departemen</h3>
            <label>
              Departemen aktual
              <span className={styles.inputWrap}>
                <select name="department" defaultValue={department.id} disabled={saving} required>
                  {departments.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.unit}</option>)}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
            <p className={styles.departmentHint}>Berlaku untuk {fullDate.format(new Date(date))}.</p>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.correctionActions}>
              <button type="button" className={styles.secondary} disabled={saving} onClick={() => edit(null)}>Batal</button>
              <button type="submit" className={styles.primary} disabled={saving}>{saving ? "Menyimpan…" : "Simpan Departemen"}</button>
            </div>
          </form>
        )}

        <dl className={styles.timeCards}>
          <div><LogIn className={styles.scanIn} aria-hidden="true" /><dt>Jam Masuk</dt><dd>{formatTime(shift.start)}</dd></div>
          <div><LogOut className={styles.scanOut} aria-hidden="true" /><dt>Jam Keluar</dt><dd>{formatTime(shift.end)}</dd>{shift.end && endDate !== date && <small>{fullDate.format(new Date(endDate))}</small>}</div>
          <div><Clock aria-hidden="true" /><dt>Durasi Kerja</dt><dd>{duration(shift.start, shift.end)}</dd></div>
        </dl>

        {editing === "time" && (
          <form className={styles.correction} onSubmit={saveCorrection}>
            <h3>Koreksi jam kerja</h3>
            <div>
              <label>Jam masuk<input type="time" name="start" step="1" defaultValue={shift.start ? formatTime(shift.start) : ""} disabled={saving} required /></label>
              <label>Jam keluar<input type="time" name="end" step="1" defaultValue={shift.end ? formatTime(shift.end) : ""} disabled={saving} required /></label>
            </div>
            <label>Tanggal keluar<input type="date" name="endDate" min={date} defaultValue={endDate} disabled={saving} required /></label>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.correctionActions}>
              <button type="button" className={styles.secondary} disabled={saving} onClick={() => edit(null)}>Batal</button>
              <button type="submit" className={styles.primary} disabled={saving}>{saving ? "Menyimpan…" : "Simpan koreksi"}</button>
            </div>
          </form>
        )}

        <section className={styles.scans}>
          <h3>Riwayat Scan Face ID</h3>
          <table>
            <thead><tr><th scope="col">No</th><th scope="col">Waktu Scan</th><th scope="col">I/O</th><th scope="col">Mesin</th></tr></thead>
            <tbody>
              {shift.scans.map((scan, index) => <tr key={scan.id}><td>{index + 1}</td><td>{formatScan(scan.scannedAt)}</td><td><span className={styles.badge} data-tone={scan.io === 1 ? "green" : "red"}>{scan.io === 1 ? "Masuk" : "Keluar"}</span></td><td>{scan.device}</td></tr>)}
            </tbody>
          </table>
        </section>

        <section className={styles.note}>
          <FileText size={20} aria-hidden="true" />
          <div>
            <h3>Keterangan</h3>
            <p>{shift.corrected ? "Jam kerja diperbarui secara manual. Riwayat scan menampilkan catatan asli." : !shift.start ? "Scan masuk belum tercatat. Periksa dan koreksi jam kerja bila diperlukan." : !shift.end ? "Scan keluar belum tercatat. Periksa dan koreksi jam kerja bila diperlukan." : shift.needsCorrection ? "Urutan scan perlu diperiksa dan dikoreksi bila diperlukan." : "Scan masuk dan keluar tercatat lengkap."}</p>
          </div>
        </section>
      </div>

      <footer className={styles.drawerFooter}>
        <button type="button" className={styles.secondary} onClick={() => edit("time")} disabled={saving || editing === "time"}><Pencil size={17} aria-hidden="true" /> Koreksi Absensi</button>
        <button type="button" className={styles.primary} onClick={onClose} disabled={saving}>Tutup</button>
      </footer>
    </>
  );
}
