import { CalendarDays, Check, ChevronDown, Clock, FileText, IdCard, LogIn, LogOut, Pencil, UserRound, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { duration, formatScan, formatTime, fullDate, localDateTime, type RecapChange, type RecapDepartment, type RecapEmployee, type RecapShift } from "./recap-data";
import styles from "./attendance-recap.module.css";

type AttendanceDetailProps = {
  employee: RecapEmployee;
  date: string;
  shift?: RecapShift;
  defaultDepartmentId: string;
  departments: RecapDepartment[];
  onSave: (change: RecapChange) => Promise<void>;
  onClose: () => void;
};

function timeValue(value: FormDataEntryValue | null) {
  const time = String(value ?? "");
  return time.length === 5 ? `${time}:00` : time;
}

function attendanceNote(shift?: RecapShift) {
  if (!shift) return "Jika shift melewati tengah malam, pilih tanggal keluar berikutnya.";
  if (!shift.scans.length) return "Shift ini dicatat secara manual.";
  if (shift.corrected) return "Jam kerja diperbarui secara manual. Riwayat scan menampilkan catatan asli.";
  if (!shift.start) return "Scan masuk belum tercatat. Periksa dan koreksi jam kerja bila diperlukan.";
  if (!shift.end) return "Scan keluar belum tercatat. Periksa dan koreksi jam kerja bila diperlukan.";
  if (shift.needsCorrection) return "Urutan scan perlu diperiksa dan dikoreksi bila diperlukan.";
  return "Scan masuk dan keluar tercatat lengkap.";
}

export function AttendanceDetail({ employee, date, shift, defaultDepartmentId, departments, onSave, onClose }: AttendanceDetailProps) {
  const [editing, setEditing] = useState(!shift);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const sourceDepartment = shift?.sourceDepartment ?? employee.department;
  const department = shift?.department ?? departments.find((item) => item.id === defaultDepartmentId) ?? sourceDepartment;
  const initialStart = shift?.start ? formatTime(shift.start) : "";
  const initialEnd = shift?.end ? formatTime(shift.end) : "";
  const endDate = shift?.end ? localDateTime(shift.end).slice(0, 10) : date;
  const differentDepartment = department.id !== sourceDepartment.id;

  function edit(value: boolean) {
    setEditing(value);
    setError("");
  }

  async function saveCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const values = new FormData(event.currentTarget);
    const departmentId = String(values.get("department") ?? "");
    const start = timeValue(values.get("start"));
    const end = timeValue(values.get("end"));
    const nextEndDate = String(values.get("endDate") ?? "");
    const departmentChanged = !shift || departmentId !== department.id;
    const timeChanged = !shift || start !== initialStart || end !== initialEnd || nextEndDate !== endDate;
    const confirmsCorrection = !departmentChanged && shift?.needsCorrection && start && end;

    if ((timeChanged || confirmsCorrection) && (!start || !end || !nextEndDate)) {
      setError("Lengkapi jam masuk, jam keluar, dan tanggal keluar untuk koreksi waktu.");
      return;
    }
    if (!departmentChanged && !timeChanged && !confirmsCorrection) {
      edit(false);
      return;
    }

    const change: RecapChange = { action: "edit" };
    if (departmentChanged) change.departmentId = departmentId;
    if (timeChanged || confirmsCorrection) change.correction = { start, end, endDate: nextEndDate };

    setSaving(true);
    setError("");
    try {
      await onSave(change);
      edit(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Perubahan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className={styles.drawerHeading}>
        <div>
          <h2 id="attendance-detail-title">{shift ? "Detail Absensi" : "Tambah Absensi"}</h2>
          <p>{shift?.scans.length ? "Informasi kehadiran dari scan Face ID." : "Pencatatan jam kerja secara manual."}</p>
        </div>
        <button type="button" className={styles.iconButton} onClick={onClose} aria-label="Tutup detail" disabled={saving}><X size={22} /></button>
      </header>

      <div className={styles.drawerBody}>
        <section className={styles.profile} aria-label="Karyawan">
          <span className={styles.avatar}><UserRound aria-hidden="true" /></span>
          <div>
            <h3>{employee.name}</h3>
            <dl>
              <div><dt><IdCard aria-hidden="true" /> NIP</dt><dd>{employee.nip}</dd></div>
            </dl>
          </div>
        </section>

        <div className={styles.dateCard}>
          <strong><CalendarDays size={18} aria-hidden="true" /> {fullDate.format(new Date(date))}</strong>
          {shift && <span className={styles.badge} data-tone={shift.needsCorrection ? "amber" : "green"}>
            {!shift.needsCorrection && <Check size={15} aria-hidden="true" />}
            {shift.needsCorrection ? "Perlu koreksi" : !shift.scans.length ? "Manual" : shift.corrected ? "Dikoreksi" : "Terverifikasi"}
          </span>}
        </div>

        {shift && <dl className={styles.timeCards}>
          <div><LogIn className={styles.scanIn} aria-hidden="true" /><dt>Jam Masuk</dt><dd>{formatTime(shift.start)}</dd></div>
          <div><LogOut className={styles.scanOut} aria-hidden="true" /><dt>Jam Keluar</dt><dd>{formatTime(shift.end)}</dd>{shift.end && endDate !== date && <small>{fullDate.format(new Date(endDate))}</small>}</div>
          <div><Clock aria-hidden="true" /><dt>Durasi Kerja</dt><dd>{duration(shift.start, shift.end)}</dd></div>
        </dl>}

        {editing || !shift ? (
          <form id="attendance-correction-form" className={styles.editForm} onSubmit={saveCorrection}>
            <section className={styles.correction} aria-labelledby="edit-department-title">
              <h3 id="edit-department-title">{shift ? "Ubah Departemen" : "Departemen Kerja"}</h3>
              <label>
                Departemen aktual
                <span className={styles.inputWrap}>
                  <select name="department" defaultValue={department.id} disabled={saving} required>
                    {departments.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.unit}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </span>
              </label>
              <dl className={styles.originalDepartment}>
                <dt>Departemen asal</dt><dd>{sourceDepartment.name}</dd>
              </dl>
            </section>

            <section className={styles.correction} aria-labelledby="edit-time-title">
              <h3 id="edit-time-title">{shift ? "Koreksi Jam Kerja" : "Jam Kerja"}</h3>
              <div className={styles.editTimes}>
                <label>Jam masuk<input type="time" name="start" step="1" defaultValue={initialStart} disabled={saving} required={!shift} /></label>
                <label>Jam keluar<input type="time" name="end" step="1" defaultValue={initialEnd} disabled={saving} required={!shift} /></label>
              </div>
              <label>Tanggal keluar<input type="date" name="endDate" min={date} defaultValue={endDate} disabled={saving} required={!shift} /></label>
            </section>
            {error && <p role="alert" className={styles.formError}>{error}</p>}
          </form>
        ) : (
          <>
            <section className={styles.assignment} aria-labelledby="assignment-title">
              <h3 id="assignment-title">Departemen Kerja</h3>
              <table>
                <thead><tr><th scope="col">Departemen Asal</th><th scope="col">Departemen Aktual</th></tr></thead>
                <tbody><tr>
                  <td><strong>{sourceDepartment.name}</strong><small>{sourceDepartment.unit}</small></td>
                  <td data-changed={differentDepartment}><strong>{department.name}</strong><small>{department.unit}</small></td>
                </tr></tbody>
              </table>
            </section>

            {shift.scans.length > 0 && <section className={styles.scans}>
              <h3>Riwayat Scan Face ID</h3>
              <table>
                <thead><tr><th scope="col">No</th><th scope="col">Waktu Scan</th><th scope="col">I/O</th><th scope="col">Mesin</th></tr></thead>
                <tbody>
                  {shift.scans.map((scan, index) => <tr key={scan.id}><td>{index + 1}</td><td>{formatScan(scan.scannedAt)}</td><td><span className={styles.badge} data-tone={scan.io === 1 ? "green" : "red"}>{scan.io === 1 ? "Masuk" : "Keluar"}</span></td><td>{scan.device}</td></tr>)}
                </tbody>
              </table>
            </section>}
          </>
        )}
        <section className={styles.note}>
          <FileText size={20} aria-hidden="true" />
          <div>
            <h3>Keterangan</h3>
            <p>{attendanceNote(shift)}</p>
          </div>
        </section>
      </div>

      <footer className={styles.drawerFooter}>
        {editing ? (
          <>
            <button type="button" className={styles.secondary} onClick={shift ? () => edit(false) : onClose} disabled={saving}>Batal</button>
            <button type="submit" form="attendance-correction-form" className={styles.primary} disabled={saving}>{saving ? "Menyimpan…" : "Simpan Perubahan"}</button>
          </>
        ) : (
          <>
            <button type="button" className={styles.secondary} onClick={() => edit(true)}><Pencil size={17} aria-hidden="true" /> Koreksi Absensi</button>
            <button type="button" className={styles.primary} onClick={onClose}>Tutup</button>
          </>
        )}
      </footer>
    </>
  );
}
