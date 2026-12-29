import type { Metadata } from "next";
import { Payroll } from "@/views/payroll/payroll";

export const metadata: Metadata = { title: "Penggajian | Avelis" };

export default function PayrollPage() {
  return <Payroll />;
}
