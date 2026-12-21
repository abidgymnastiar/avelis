"use client";

import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useActionState, useState } from "react";
import { login } from "./actions";
import styles from "./login.module.css";

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [message, action, pending] = useActionState(login, "");
  const PasswordVisibilityIcon = showPassword ? Eye : EyeOff;

  return (
    <form className={styles.form} action={action}>
      <div className={styles.fields}>
        <div className={styles.field}>
          <label htmlFor="login-identifier">Nama pengguna</label>
          <div className={styles.inputGroup}>
            <UserRound aria-hidden="true" />
            <input
              id="login-identifier"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Masukkan nama pengguna"
              required
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="login-password">Kata sandi</label>
          <div className={styles.inputGroup}>
            <LockKeyhole aria-hidden="true" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              required
            />
            <button
              className={styles.visibility}
              type="button"
              aria-label={
                showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
              }
              aria-controls="login-password"
              onClick={() => setShowPassword((visible) => !visible)}
            >
              <PasswordVisibilityIcon aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <button className={styles.signIn} type="submit" disabled={pending}>
        {pending ? "Memproses..." : "Masuk"}
      </button>

      <p className={styles.status} role="status">
        {message}
      </p>
    </form>
  );
}
