import type { Metadata } from "next";
import { leaveAndOvertimeLink } from "@/components/workspace/navigation";
import { ModulePlaceholder } from "@/views/module-placeholder";

export const metadata: Metadata = { title: `${leaveAndOvertimeLink.label} | Avelis` };

export default function LeaveAndOvertimePage() {
  return <ModulePlaceholder item={leaveAndOvertimeLink} />;
}
