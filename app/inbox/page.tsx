"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Inbox } from "lucide-react";
import { EmptyState, Page, PageHeader } from "@/components/shell/ui";
import { ItemChip } from "@/components/shell/ItemChip";
import { ago, attentionSummary, inboxItems } from "@/lib/org";
import { INFO } from "@/components/InfoTip";
import { useOrg } from "@/lib/useOrg";

type Tab = "all" | "needs_you" | "draft" | "suggestion";

export default function InboxPage() {
  const snap = useOrg();
  const [tab, setTab] = useState<Tab>("all");
  if (!snap) return <Page />;
  const all = inboxItems(snap.org, snap.flows);
  const sum = attentionSummary(all);
  const n = { all: sum.total, needs_you: sum.needs, draft: sum.drafts, suggestion: sum.suggestions };
  const items = tab === "all" ? all : all.filter((i) => i.status === tab);
  const tabs: [Tab, string][] = [["all", "All"], ["needs_you", "Needs you"], ["draft", "Draft for you"], ["suggestion", "Suggestions"]];
  return (
    <Page>
      <PageHeader title="Needs you" info={INFO.needsYou} />
      {all.length === 0 ? (
        <EmptyState
          icon={Inbox}
          text="Nothing is waiting on you. Run practice on an employee and anything that needs your input shows up here."
          action={{ label: "Go to AI employees", href: "/employees" }}
        />
      ) : (
        <>
          <div role="tablist" className="mb-4 flex flex-wrap gap-1">
            {tabs.map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors ${
                  tab === k ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-soft hover:text-ink"
                }`}
              >
                {label} <span className="text-xs opacity-70">{n[k]}</span>
              </button>
            ))}
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {items.map((i) => (
              <li key={`${i.employeeId}-${i.caseId}`}>
                <Link
                  href={i.href}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3.5 hover:bg-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-medium">{i.caseTitle}</span>
                    <span className="text-sm text-muted">{i.caseSubtitle}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ItemChip status={i.status} />
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-faint sm:block" />
                  </div>
                  <div className="col-span-2 min-w-0">
                    <p className="line-clamp-2 text-sm text-muted">{i.reason}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-faint">
                      <span className="rounded-full bg-soft px-2 py-0.5 font-medium text-muted">{i.employeeName}</span>
                      <span>{ago(i.at)}</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  );
}
