import type { Metadata } from "next";
import { AttendanceCorrection } from "@/views/attendance-correction/attendance-correction";

export const metadata: Metadata = { title: "Koreksi Absensi | Avelis" };

export default function AttendanceCorrectionPage() {
  return <AttendanceCorrection />;
}
