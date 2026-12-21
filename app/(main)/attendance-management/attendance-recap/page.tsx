import type { Metadata } from "next";
import { AttendanceRecap } from "@/views/attendance-recap/attendance-recap";

export const metadata: Metadata = { title: "Rekap Absensi | Avelis" };

export default function AttendanceRecapPage() {
  return <AttendanceRecap />;
}
