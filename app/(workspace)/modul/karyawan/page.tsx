import type { Metadata } from "next";
import { EmployeeList } from "@/features/employees/employee-list";

export const metadata: Metadata = { title: "Data Karyawan | Avelis" };

export default function EmployeesPage() {
  return <EmployeeList />;
}
