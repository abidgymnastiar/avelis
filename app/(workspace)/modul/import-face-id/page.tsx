import type { Metadata } from "next";
import { AttendanceImport } from "@/features/attendance-import/attendance-import";

export const metadata: Metadata = { title: "Import Data Face ID | Avelis" };

export default function AttendanceImportPage() {
  return <AttendanceImport />;
}
