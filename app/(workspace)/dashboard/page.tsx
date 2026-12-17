import type { Metadata } from "next";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";

export const metadata: Metadata = { title: "Dashboard | Avelis" };

export default function DashboardPage() {
  return <DashboardView />;
}
