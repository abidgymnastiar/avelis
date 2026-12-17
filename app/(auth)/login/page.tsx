import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import background from "@/public/background/Background.png";
import blueLogo from "@/public/logo/Logo-Light.png";
import { LoginForm } from "./login-form";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Masuk | Avelis",
  description: "Masuk untuk mengakses ruang kerja Avelis.",
};

export default function LoginPage() {
  return (
    <main className={styles.screen}>
      <Image
        src={background}
        alt=""
        fill
        sizes="100vw"
        loading="eager"
        className={styles.background}
      />

      <section className={styles.card} aria-labelledby="sign-in-heading">
        <header className={styles.cardHeader}>
          <Image
            src={blueLogo}
            alt="Avelis"
            sizes="(max-width: 576px) 144px, 176px"
            loading="eager"
            className={styles.cardLogo}
          />
          <h1 id="sign-in-heading" className="sr-only">Masuk ke Avelis</h1>
          <p>Gunakan akun Anda untuk mengakses ruang kerja Avelis.</p>
        </header>

        <LoginForm />

        <Link href="/dashboard" className={styles.dashboardLink}>
          Buka Dashboard tanpa login
        </Link>

        <footer className={styles.copyright}>
          © 2026 Avelis. Seluruh hak cipta dilindungi.
        </footer>
      </section>
    </main>
  );
}
