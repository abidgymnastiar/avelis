import { useRef, useState, type Ref } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, Menu, Search, UserRound } from "lucide-react";
import { navigationItems } from "./workspace/navigation";
import styles from "./navbar.module.css";

type Popover = "search" | "notifications" | "account";

type NavbarProps = {
  desktopMenuExpanded: boolean;
  mobileMenuExpanded: boolean;
  mobileMenuRef: Ref<HTMLButtonElement>;
  onToggleDesktopMenu: () => void;
  onOpenMobileMenu: () => void;
};

export function Navbar({
  desktopMenuExpanded,
  mobileMenuExpanded,
  mobileMenuRef,
  onToggleDesktopMenu,
  onOpenMobileMenu,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [popover, setPopover] = useState<Popover>();
  const [query, setQuery] = useState("");
  const [unread, setUnread] = useState(true);
  const searchInput = useRef<HTMLInputElement>(null);
  const firstResult = useRef<HTMLAnchorElement>(null);
  const filter = query.trim().toLocaleLowerCase("id");
  const matches = navigationItems.filter((item) => item.label.toLocaleLowerCase("id").includes(filter));
  const currentPage = navigationItems.find((item) => item.href === pathname);
  const searchVisible = popover === "search";

  function closePanels() {
    setPopover(undefined);
    setQuery("");
  }

  function togglePopover(panel: Popover) {
    setPopover((current) => current === panel ? undefined : panel);
  }

  return (
    <header
      className={styles.topbar}
      onKeyDown={(event) => {
        if (event.key === "Escape") setPopover(undefined);
      }}
    >
      <div className={styles.topbarTitle}>
        <button
          type="button"
          className={styles.desktopMenu}
          aria-expanded={desktopMenuExpanded}
          aria-controls="workspace-sidebar"
          aria-label="Tampilkan atau sembunyikan menu"
          onClick={onToggleDesktopMenu}
        >
          <Menu aria-hidden="true" />
        </button>
        <button
          id="workspace-mobile-menu"
          ref={mobileMenuRef}
          type="button"
          className={styles.mobileMenu}
          aria-expanded={mobileMenuExpanded}
          aria-controls="workspace-sidebar"
          aria-label="Buka menu"
          onClick={() => {
            setPopover(undefined);
            onOpenMobileMenu();
          }}
        >
          <Menu aria-hidden="true" />
        </button>
        <span>{currentPage?.label ?? "Ruang Kerja"}</span>
      </div>
      <div className={styles.headerActions}>
        <form
          className={styles.search}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (!filter || !matches[0]) return;
            router.push(matches[0].href);
            closePanels();
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setPopover(undefined);
          }}
        >
          <button
            type="button"
            className={styles.mobileSearch}
            aria-label="Cari menu"
            aria-expanded={searchVisible}
            onClick={() => {
              togglePopover("search");
              if (!searchVisible) requestAnimationFrame(() => searchInput.current?.focus());
            }}
          >
            <Search aria-hidden="true" />
          </button>
          <div className={styles.searchField} data-open={searchVisible}>
            <Search aria-hidden="true" />
            <input
              id="workspace-search"
              ref={searchInput}
              type="search"
              aria-label="Cari menu ruang kerja"
              placeholder="Cari data karyawan, absensi, atau lainnya..."
              autoComplete="off"
              value={query}
              onFocus={() => setPopover("search")}
              onChange={(event) => {
                setQuery(event.target.value);
                setPopover("search");
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  firstResult.current?.focus();
                }
              }}
            />
          </div>
          {searchVisible && (
            <div className={`${styles.popover} ${styles.searchResults}`} id="workspace-search-results">
              {matches.length === 0 && <p>Menu tidak ditemukan.</p>}
              {matches.map(({ href, label, icon: Icon }, index) => (
                <Link key={href} ref={index === 0 ? firstResult : undefined} href={href} prefetch={false} onClick={closePanels}>
                  <Icon aria-hidden="true" /> {label}
                </Link>
              ))}
            </div>
          )}
        </form>
        <div className={styles.headerItem}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Notifikasi"
            aria-expanded={popover === "notifications"}
            onClick={() => {
              togglePopover("notifications");
              setUnread(false);
            }}
          >
            <Bell aria-hidden="true" />
            {unread && <span className={styles.unread} />}
          </button>
          {popover === "notifications" && (
            <div className={styles.popover}>
              <p><strong>Notifikasi</strong></p>
              <p>3 koreksi absensi menunggu persetujuan.</p>
              <Link href="/dashboard#aktivitas" onClick={closePanels}>Lihat aktivitas <span aria-hidden="true">→</span></Link>
            </div>
          )}
        </div>
        <div className={`${styles.headerItem} ${styles.account}`}>
          <button
            type="button"
            className={styles.accountButton}
            aria-label="Menu akun Admin"
            aria-expanded={popover === "account"}
            onClick={() => togglePopover("account")}
          >
            <span className={styles.avatar}><UserRound aria-hidden="true" /></span>
            <span className={styles.accountName}>Admin</span>
            <ChevronDown aria-hidden="true" />
          </button>
          {popover === "account" && (
            <div className={styles.popover}>
              <p><strong>Admin</strong></p>
              <Link href="/login" onClick={closePanels}>Halaman masuk</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
