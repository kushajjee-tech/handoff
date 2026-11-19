import { Lightbulb } from "lucide-react";
import { StatusChip } from "@/components/DryRunView";
import type { InboxItem } from "@/lib/org";

/** Needs you / Draft for you, or the blue "Suggestion" for an earned-autonomy proposal. */
export function ItemChip({ status }: { status: InboxItem["status"] }) {
  if (status !== "suggestion") return <StatusChip status={status} />;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap text-blue-700">
      <Lightbulb className="h-3.5 w-3.5" /> Suggestion
    </span>
  );
}
