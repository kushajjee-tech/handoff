"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Dot } from "@/components/shell/ui";
import { cardInfo, type Employee, type FlowState } from "@/lib/org";

/**
 * One employee: name, job, a status chip and one live "what's next" line. The whole card is the link,
 * straight to the tab that has the next thing to do (Home and AI employees share this component).
 */
export function EmployeeCard({ employee, flow, primary, tourId }: { employee: Employee; flow: FlowState; primary?: boolean; tourId?: string }) {
  const { status, next, href } = cardInfo(employee, flow);
  return (
    <Link
      href={href}
      data-tour={tourId}
      className={`group flex min-h-[168px] flex-col rounded-xl border bg-white p-5 transition-colors hover:border-accent/60 hover:bg-accent-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        primary ? "border-accent/40 shadow-sm" : "border-line"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className={`font-semibold tracking-tight ${primary ? "text-xl" : "text-[1.0625rem]"}`}>{employee.name}</div>
          <div className="text-muted">{employee.job}</div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
          <Dot tone={status.tone} />
          {status.label}
        </span>
      </div>
      <p className="mt-4 text-[0.9375rem] leading-snug">{next}</p>
      <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-accent">
        Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
