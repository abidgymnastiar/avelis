"use client";

import { useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { Navbar } from "@/components/navbar";
import logo from "@/public/logo/Logo-Light.png";
import { navigation } from "./navigation";
import styles from "./workspace.module.css";

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileNavigation, setMobileNavigation] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const mobileMenu = useRef<HTMLButtonElement>(null);
  const closeMenu = useRef<HTMLButtonElement>(null);

  function closeMobileMenu() {
    setMobileNavigation(false);
    mobileMenu.current?.focus();
  }

  return (
    <div
      className={styles.shell}
      data-collapsed={sidebarCollapsed}
      data-menu-open={mobileNavigation}
      onKeyDown={(event) => {
        if (event.key === "Escape" && mobileNavigation) closeMobileMenu();
      }}
    >
      {mobileNavigation && <button type="button" className={styles.backdrop} aria-label="Tutup navigasi" tabIndex={-1} onClick={closeMobileMenu} />}
      <aside id="workspace-sidebar" className={styles.sidebar}>
        <div className={styles.brand}>
          <Link href="/dashboard" onClick={() => setMobileNavigation(false)}>
            <Image src={logo} alt="Avelis" sizes="132px" />
          </Link>
          <button
            ref={closeMenu}
            type="button"
            className={styles.closeMenu}
            aria-label="Tutup menu"
            onClick={closeMobileMenu}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <nav className={styles.navigation} aria-label="Navigasi utama">
          {navigation.map((group) => (
            <div className={styles.navGroup} key={group.label}>
              <p>{group.label}</p>
              <ul>
                {group.items.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={href.startsWith("/modul/") ? false : undefined}
                      aria-current={href === pathname ? "page" : undefined}
                      onClick={() => setMobileNavigation(false)}
                    >
                      <Icon aria-hidden="true" /> {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className={styles.mainColumn}>
        <Navbar
          desktopMenuExpanded={!sidebarCollapsed}
          mobileMenuExpanded={mobileNavigation}
          mobileMenuRef={mobileMenu}
          onToggleDesktopMenu={() => setSidebarCollapsed((collapsed) => !collapsed)}
          onOpenMobileMenu={() => {
            setMobileNavigation(true);
            requestAnimationFrame(() => closeMenu.current?.focus());
          }}
        />
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
