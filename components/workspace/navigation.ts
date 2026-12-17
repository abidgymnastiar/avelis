import {
  CalendarDays, ChartNoAxesColumnIncreasing, CirclePlay, ClipboardList, Clock,
  FileText, History, House, Layers3, Settings, SquarePen, Upload, Users, Wallet,
  type LucideIcon,
} from "lucide-react";

type NavigationItem = {
  slug: string;
  label: string;
  icon: LucideIcon;
  href: string;
};

function moduleLink(slug: string, label: string, icon: LucideIcon): NavigationItem {
  return { slug, label, icon, href: `/modul/${slug}` };
}

export const navigation = [
  {
    label: "Utama",
    items: [{ slug: "dashboard", label: "Dashboard", icon: House, href: "/dashboard" }],
  },
  {
    label: "Master Data",
    items: [
      moduleLink("karyawan", "Data Karyawan", Users),
      moduleLink("unit-kerja", "Unit Kerja", Layers3),
      moduleLink("shift-kerja", "Shift Kerja", CalendarDays),
    ],
  },
  {
    label: "Manajemen Absensi",
    items: [
      moduleLink("import-face-id", "Import Data Face ID", Upload),
      { slug: "rekap-absensi", label: "Rekap Absensi", icon: ClipboardList, href: "/dashboard#rekap-absensi" },
      moduleLink("koreksi-absensi", "Koreksi Absensi", SquarePen),
      moduleLink("izin-lembur", "Izin & Lembur", Clock),
    ],
  },
  {
    label: "Manajemen Penggajian",
    items: [
      moduleLink("penggajian", "Penggajian", Wallet),
      moduleLink("proses-penggajian", "Proses Penggajian", CirclePlay),
      moduleLink("riwayat-penggajian", "Riwayat Penggajian", History),
      moduleLink("slip-gaji", "Slip Gaji", FileText),
    ],
  },
  {
    label: "Lainnya",
    items: [
      moduleLink("laporan", "Laporan", ChartNoAxesColumnIncreasing),
      moduleLink("pengaturan", "Pengaturan", Settings),
    ],
  },
] satisfies { label: string; items: NavigationItem[] }[];

export const navigationItems: NavigationItem[] = navigation.flatMap((group) => group.items);
export const moduleItems = navigationItems.filter((item) => item.href.startsWith("/modul/"));
