import { CalendarDays, Check, ChevronDown, Clock, FileText, LogIn, LogOut, Pencil, UserRound, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { departments, duration, fullDate, type Department, type Selection, type Shift } from "./recap-data";
import styles from "./attendance-recap.module.css";

type AttendanceDetailProps = {
  selection: Selection;
  shift: Shift;
  corrected: boolean;
  department: Department;
  onChangeDepartment: (department: Department) => void;
  onCorrect: (shift: Shift) => void;
  onClose: () => void;
};

export function AttendanceDetail({ selection, shift, corrected, department, onChangeDepartment, onCorrect, onClose }: AttendanceDetailProps) {
  const { employee, date, scan } = selection;
  const [editing, setEditing] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(false);
  const [error, setError] = useState("");

  function saveDepartment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("department");
    const nextDepartment = departments.find((item) => item.name === name);
    if (!nextDepartment) return;
    onChangeDepartment(nextDepartment);
    setEditingDepartment(false);
  }

  function saveCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const startValue = String(values.get("start"));
    const endValue = String(values.get("end"));
    const start = startValue.length === 5 ? `${startValue}:00` : startValue;
    const end = endValue.length === 5 ? `${endValue}:00` : endValue;
    if (end <= start) {
      setError("Jam keluar harus setelah jam masuk.");
      return;
    }
    onCorrect({ start, end });
    setEditing(false);
    setError("");
  }

  return (
    <>
      <header className={styles.drawerHeading}>
        <div>
          <h2 id="attendance-detail-title">Detail Absensi</h2>
          <p>Informasi kehadiran dari scan Face ID.</p>
        </div>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Tutup detail"><X size={22} /></button>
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
                  <button type="button" className={styles.changeDepartment} aria-label="Ubah departemen" aria-expanded={editingDepartment} onClick={() => setEditingDepartment((current) => !current)}>
                    <Pencil size={14} aria-hidden="true" /> Ubah
                  </button>
                </dd>
              </div>
              <div><dt>Unit kerja</dt><dd>{department.unit}</dd></div>
              {department.name !== employee.department.name && <div><dt>Bagian asal</dt><dd>{employee.department.name}</dd></div>}
            </dl>
          </div>
        </section>

        <div className={styles.dateCard}>
          <strong><CalendarDays size={18} aria-hidden="true" /> {fullDate.format(new Date(date))}</strong>
          <span className={styles.badge} data-tone={shift.end ? "green" : "amber"}>
            {shift.end && <Check size={15} aria-hidden="true" />}
            {corrected ? "Dikoreksi" : shift.end ? "Terverifikasi" : "Perlu koreksi"}
          </span>
        </div>

        {editingDepartment && (
          <form className={styles.correction} onSubmit={saveDepartment}>
            <h3>Ubah Departemen</h3>
            <label>
              Departemen aktual
              <span className={styles.inputWrap}>
                <select name="department" defaultValue={department.name} required>
                  {departments.map((item) => <option key={item.name} value={item.name}>{item.name} — {item.unit}</option>)}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
            <p className={styles.departmentHint}>Berlaku untuk {fullDate.format(new Date(date))}.</p>
            <div className={styles.correctionActions}>
              <button type="button" className={styles.secondary} onClick={() => setEditingDepartment(false)}>Batal</button>
              <button type="submit" className={styles.primary}>Simpan Departemen</button>
            </div>
          </form>
        )}

        <dl className={styles.timeCards}>
          <div><LogIn className={styles.scanIn} aria-hidden="true" /><dt>Jam Masuk</dt><dd>{shift.start}</dd></div>
          <div><LogOut className={styles.scanOut} aria-hidden="true" /><dt>Jam Keluar</dt><dd>{shift.end ?? "—"}</dd></div>
          <div><Clock aria-hidden="true" /><dt>Durasi Kerja</dt><dd>{shift.end ? duration(shift.start, shift.end) : "—"}</dd></div>
        </dl>

        {editing && (
          <form className={styles.correction} onSubmit={saveCorrection}>
            <h3>Koreksi jam kerja</h3>
            <div>
              <label>Jam masuk<input type="time" name="start" step="1" defaultValue={shift.start} required /></label>
              <label>Jam keluar<input type="time" name="end" step="1" defaultValue={shift.end ?? ""} required /></label>
            </div>
            <p>Perubahan data dummy berlaku selama halaman ini terbuka.</p>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.correctionActions}>
              <button type="button" className={styles.secondary} onClick={() => { setEditing(false); setError(""); }}>Batal</button>
              <button type="submit" className={styles.primary}>Simpan koreksi</button>
            </div>
          </form>
        )}

        <section className={styles.scans}>
          <h3>Riwayat Scan Face ID</h3>
          <table>
            <thead><tr><th scope="col">No</th><th scope="col">Waktu Scan</th><th scope="col">I/O</th><th scope="col">Mesin</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>{date.split("-").reverse().join("-")} {scan.start}</td><td><span className={styles.badge} data-tone="green">Masuk</span></td><td>{employee.department.device}</td></tr>
              {scan.end && <tr><td>2</td><td>{date.split("-").reverse().join("-")} {scan.end}</td><td><span className={styles.badge} data-tone="red">Keluar</span></td><td>{employee.department.device}</td></tr>}
            </tbody>
          </table>
        </section>

        <section className={styles.note}>
          <FileText size={20} aria-hidden="true" />
          <div>
            <h3>Keterangan</h3>
            <p>{corrected ? "Jam kerja diperbarui secara manual. Riwayat scan tetap menampilkan catatan asli." : shift.end ? "Scan masuk dan keluar tercatat lengkap." : "Scan keluar belum tercatat. Periksa dan koreksi jam kerja bila diperlukan."}</p>
          </div>
        </section>
      </div>

      <footer className={styles.drawerFooter}>
        <button type="button" className={styles.secondary} onClick={() => setEditing(true)} disabled={editing}><Pencil size={17} aria-hidden="true" /> Koreksi Absensi</button>
        <button type="button" className={styles.primary} onClick={onClose}>Tutup</button>
      </footer>
    </>
  );
}
