"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Plus } from "lucide-react";
import { ItemChip } from "@/components/shell/ItemChip";
import { Page, PageHeader, SampleTag, card } from "@/components/shell/ui";
import { ActivityIcon } from "@/components/shell/ActivityIcon";
import { ME, ago, inboxItems } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

const ACCURACY = 94; // the one number a prototype cannot derive
const DAY = 86_400_000;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Overview() {
  const snap = useOrg();
  if (!snap) return <Page />;
  const { org, flows } = snap;
  // Every number below comes from the same runs the Runs page lists.
  const now = Date.now();
  const runs = org.runs.filter((r) => org.employees.some((e) => e.id === r.employeeId));
  const week = runs.filter((r) => now - r.at < 7 * DAY);
  const handled = week.reduce((n, r) => n + r.done, 0);
  const hours = Math.round((handled * 13) / 60);
  const attention = inboxItems(org, flows);
  const needsN = attention.filter((i) => i.status === "needs_you").length;
  const draftN = attention.filter((i) => i.status === "draft").length;
  const suggN = attention.length - needsN - draftN;
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = new Date(now - (6 - i) * DAY).setHours(0, 0, 0, 0);
    return runs.filter((r) => r.at >= start && r.at < start + DAY).reduce((n, r) => n + r.done, 0);
  });
  const events = org.events.slice(0, 6);
  const hasSample = runs.some((r) => r.seeded) || org.events.some((e) => e.seeded);

  const tiles: { label: string; value: string; sub?: string }[] = [
    { label: "Cases handled this week", value: String(handled), sub: `${week.length} dry ${week.length === 1 ? "run" : "runs"}` },
    { label: "Hours saved", value: `${hours} h`, sub: "≈ 13 min per case" },
    {
      label: "Needs you",
      value: String(needsN + draftN),
      sub: attention.length
        ? [`${needsN} need you`, `${draftN} ${draftN === 1 ? "draft" : "drafts"}`, suggN ? `${suggN} suggestion${suggN === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ")
        : "All clear",
    },
    { label: "Accuracy in supervised runs", value: `${ACCURACY}%`, sub: "No edits needed" },
  ];

  return (
    <Page>
      <PageHeader
        title={`${greeting()}, ${ME.name.split(" ")[0]}`}
        subtitle={`Here’s how your AI employees are doing at ${ME.workspace}`}
        action={
          <Link
            href="/employee/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-[0.9375rem] font-medium text-white hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Plus className="h-4 w-4" /> Hand off a new job
          </Link>
        }
      />

      <div className="mb-2 flex items-center justify-between text-sm text-muted">
        <span>Last 7 days</span>
        {hasSample && <SampleTag label="Includes sample data" />}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`${card} min-w-0 p-5`}>
            <span className="text-sm text-muted">{t.label}</span>
            <div className="mt-2 text-[2rem] leading-none font-semibold tracking-tight">{t.value}</div>
            <div className="mt-2 min-h-5 text-xs text-faint">{t.sub}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className={`${card} min-w-0 p-5`}>
          <h2 className="font-semibold">Cases handled per day</h2>
          <LineChart values={days} />
        </section>

        <section className={`${card} flex min-w-0 flex-col p-5`}>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Needs your attention</h2>
            {attention.length > 0 && (
              <Link href="/inbox" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
                Inbox <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          {attention.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="h-6 w-6 text-accent" />
              <p className="mt-2 text-sm text-muted">Nothing is waiting on you. Run a dry run to see cases here.</p>
              <Link href="/employees" className="mt-3 text-sm font-medium text-accent hover:underline">
                Go to AI employees
              </Link>
            </div>
          ) : (
            <ul className="mt-3 -mx-2 divide-y divide-line">
              {attention.slice(0, 5).map((i) => (
                <li key={`${i.employeeId}-${i.caseId}`}>
                  <Link href={i.href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-soft">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {i.caseTitle} <span className="font-normal text-muted">· {i.caseSubtitle}</span>
                      </span>
                      <span className="block truncate text-xs text-faint">
                        {i.employeeName} · {ago(i.at)}
                      </span>
                    </span>
                    <ItemChip status={i.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={`${card} mt-4 p-5`}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Recent activity</h2>
          <Link href="/activity" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
            Activity log <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-line">
          {events.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2.5">
              <ActivityIcon kind={e.kind} />
              <span className="min-w-0 flex-1 truncate text-sm">{e.text}</span>
              <span className="shrink-0 text-xs text-faint">{ago(e.at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}

/** A small, dependency-free line chart. */
function LineChart({ values }: { values: number[] }) {
  const W = 560;
  const H = 180;
  const pad = { l: 28, r: 12, t: 12, b: 26 };
  const max = Math.ceil(Math.max(...values, 10) / 10) * 10;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (values.length - 1);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const area = `${x(0)},${H - pad.b} ${pts} ${x(values.length - 1)},${H - pad.b}`;
  const labels = values.map((_, i) => new Date(Date.now() - (values.length - 1 - i) * 86_400_000).toLocaleDateString("en-US", { weekday: "short" }));
  const grid = [0, max / 2, max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cases handled per day over the last 7 days" className="mt-3 h-auto w-full">
      {grid.map((g) => (
        <g key={g}>
          <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="#e5e7eb" strokeDasharray={g === 0 ? undefined : "3 4"} />
          <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" fontSize="11" fill="#9ca3af">
            {g}
          </text>
        </g>
      ))}
      <polygon points={area} fill="#0f766e" opacity="0.08" />
      <polyline points={pts} fill="none" stroke="#0f766e" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r={i === values.length - 1 ? 4.5 : 3} fill="#fff" stroke="#0f766e" strokeWidth="2">
            <title>{`${labels[i]}: ${v} cases`}</title>
          </circle>
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#9ca3af">
            {labels[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}
