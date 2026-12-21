import { CalendarDays, Check, Layers3, LogOut, Save, SquarePen, UserRound, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { demoEmployees } from "../attendance-recap/recap-data";
import shared from "../attendance-recap/attendance-recap.module.css";
import { auditDate, formatWorkDate, reasons, type Correction, type CorrectionInput, type Reason } from "./correction-data";
import styles from "./attendance-correction.module.css";

type DrawerProps = {
  record: Correction | null;
  onClose: () => void;
  onSave: (values: CorrectionInput) => string | undefined;
  onValidate: (record: Correction) => void;
};

export function CorrectionDrawer({ record, onClose, onSave, onValidate }: DrawerProps) {
  const [nip, setNip] = useState(record?.employee.nip ?? "");
  const [note, setNote] = useState(record?.note ?? "");
  const [error, setError] = useState("");
  const employee = demoEmployees.find((item) => item.nip === nip);
  const readOnly = Boolean(record && record.status !== "needed");
  const title = !record ? "Tambah Koreksi" : readOnly ? "Detail Koreksi" : "Koreksi Absensi";

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const start = String(data.get("start"));
    const end = String(data.get("end"));
    if (!employee) {
      setError("Pilih karyawan terlebih dahulu.");
      return;
    }
    if (end <= start) {
      setError("Jam keluar harus setelah jam masuk.");
      return;
    }
    const failure = onSave({
      employee,
      date: String(data.get("date")),
      start,
      end,
      reason: data.get("reason") as Reason,
      note: note.trim(),
    });
    if (failure) setError(failure);
  }

  return (
    <>
      <header className={shared.drawerHeading}>
        <div className={styles.drawerTitle}>
          <span><SquarePen size={21} aria-hidden="true" /></span>
          <h2 id="correction-drawer-title">{title}</h2>
        </div>
        <button type="button" className={shared.iconButton} onClick={onClose} aria-label="Tutup panel"><X size={22} /></button>
      </header>

      <div className={shared.drawerBody}>
        {record && (
          <>
            <section className={styles.employee} aria-label="Karyawan">
              <span className={shared.avatar}><UserRound aria-hidden="true" /></span>
              <div>
                <h3>{record.employee.name}</h3>
                <p>{formatWorkDate(record.date, true)} <span aria-hidden="true">·</span> {record.employee.department.name}</p>
              </div>
            </section>
            <dl className={styles.original} aria-label="Catatan scan awal">
              <div data-missing={!record.original.start}>
                <CalendarDays aria-hidden="true" /><dt>Jam Masuk Awal</dt><dd>{record.original.start || "Tidak ada"}</dd>
              </div>
              <div data-missing={!record.original.end}>
                <LogOut aria-hidden="true" /><dt>Jam Keluar Awal</dt><dd>{record.original.end || "Tidak ada"}</dd>
              </div>
            </dl>
          </>
        )}

        <form id="attendance-correction-form" className={styles.form} onSubmit={save}>
          <h3>{readOnly ? "Data Hasil Koreksi" : "Ubah Data Absensi"}</h3>
          <fieldset disabled={readOnly} aria-label="Data absensi">
            {!record && (
              <label>Karyawan <span aria-hidden="true">*</span>
                <select required value={nip} onChange={(event) => setNip(event.target.value)}>
                  <option value="">Pilih karyawan</option>
                  {demoEmployees.map((item) => <option key={item.nip} value={item.nip}>{item.name} · {item.nip}</option>)}
                </select>
              </label>
            )}
            <label>Tanggal Kerja <span aria-hidden="true">*</span>
              <input type="date" name="date" required defaultValue={record?.date ?? ""} />
            </label>

            <div className={styles.hours}>
              <label>Jam Masuk <span aria-hidden="true">*</span>
                <input type="time" name="start" required defaultValue={record?.proposal?.start ?? (record?.original.start || "08:00")} />
              </label>
              <label>Jam Keluar <span aria-hidden="true">*</span>
                <input type="time" name="end" required defaultValue={record?.proposal?.end ?? "17:00"} />
              </label>
            </div>

            <label>Alasan Koreksi <span aria-hidden="true">*</span>
              <select name="reason" defaultValue={record?.reason ?? ""} required>
                <option value="" disabled>Pilih alasan koreksi</option>
                {reasons.map((reason) => <option key={reason}>{reason}</option>)}
              </select>
            </label>
            <label>Catatan
              <textarea name="note" maxLength={200} rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Tambahkan catatan jika perlu" />
              {!readOnly && <span className={styles.counter}>{note.length}/200</span>}
            </label>
          </fieldset>
          {error && <p role="alert" className={shared.error}>{error}</p>}
        </form>

        <section className={styles.audit} aria-labelledby="correction-audit-title">
          <span><Layers3 size={21} aria-hidden="true" /></span>
          <div>
            <h3 id="correction-audit-title">Riwayat Koreksi (Audit)</h3>
            {record?.audit.length ? (
              <ul>
                {record.audit.map(({ action, at }) => (
                  <li key={action}>
                    <strong>{action}</strong>
                    <span>Admin <span aria-hidden="true">·</span> <time dateTime={at}>{auditDate.format(new Date(at))} WIB</time></span>
                  </li>
                ))}
              </ul>
            ) : <p>Belum ada aktivitas koreksi.</p>}
          </div>
        </section>
      </div>

      <footer className={shared.drawerFooter}>
        <button type="button" className={shared.secondary} onClick={onClose}>{readOnly ? "Tutup" : "Batal"}</button>
        {!readOnly && (
          <button type="submit" form="attendance-correction-form" className={shared.primary}><Save size={17} aria-hidden="true" /> Simpan Koreksi</button>
        )}
        {record?.status === "pending" && (
          <button type="button" className={shared.primary} onClick={() => onValidate(record)}><Check size={18} aria-hidden="true" /> Validasi Koreksi</button>
        )}
      </footer>
    </>
  );
}
