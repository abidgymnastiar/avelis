import {
  CalendarDays, CalendarRange, ChartNoAxesColumnIncreasing, CirclePlay, ClipboardList, Clock,
  FileText, History, House, Settings, SquarePen, Upload, Users, Wallet,
  type LucideIcon,
} from "lucide-react";

type NavigationItem = {
  slug: string;
  label: string;
  icon: LucideIcon;
  href: string;
  prefetch?: false;
};

function moduleLink(section: string, slug: string, label: string, icon: LucideIcon): NavigationItem {
  return { slug, label, icon, href: `/${section}/${slug}`, prefetch: false };
}

export const settingsLink = moduleLink("other", "pengaturan", "Pengaturan", Settings);
export const leaveAndOvertimeLink = moduleLink("attendance-management", "leave-and-overtime", "Izin & Lembur", Clock);

export const navigation: { label: string; items: NavigationItem[] }[] = [
  {
    label: "Utama",
    items: [{ slug: "dashboard", label: "Dashboard", icon: House, href: "/dashboard" }],
  },
  {
    label: "Master Data",
    items: [
      moduleLink("master-data", "employees", "Data Karyawan", Users),
      moduleLink("master-data", "periode", "Master Periode", CalendarRange),
      moduleLink("master-data", "shift-kerja", "Shift Kerja", CalendarDays),
    ],
  },
  {
    label: "Manajemen Absensi",
    items: [
      moduleLink("attendance-management", "import-face-id", "Import Data Face ID", Upload),
      moduleLink("attendance-management", "attendance-recap", "Rekap Absensi", ClipboardList),
      moduleLink("attendance-management", "attendance-correction", "Koreksi Absensi", SquarePen),
      leaveAndOvertimeLink,
    ],
  },
  {
    label: "Manajemen Penggajian",
    items: [
      moduleLink("payroll-management", "penggajian", "Penggajian", Wallet),
      moduleLink("payroll-management", "proses-penggajian", "Proses Penggajian", CirclePlay),
      moduleLink("payroll-management", "riwayat-penggajian", "Riwayat Penggajian", History),
      moduleLink("payroll-management", "slip-gaji", "Slip Gaji", FileText),
    ],
  },
  {
    label: "Lainnya",
    items: [
      moduleLink("other", "laporan", "Laporan", ChartNoAxesColumnIncreasing),
      settingsLink,
    ],
  },
];

export const navigationItems: NavigationItem[] = navigation.flatMap((group) => group.items);
