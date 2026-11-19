"use client";
import Link from "next/link";
import { ArrowRight, Check, Download } from "lucide-react";
import { Button } from "@/components/ui";
import { downloadMarkdown } from "@/lib/export";
import type { Playbook } from "@/lib/types";

/**
 * Step ④ — the closing moment (V3 §3.2). A simulation: nothing goes live. This is where the
 * progressive-autonomy story lands, on one screen with one main action.
 */
export function HandoffSummary({ name, playbook, cases }: { name: string; playbook: Playbook; cases: number }) {
  const n = (l: "do" | "draft" | "ask") => playbook.trust.filter((t) => t.level === l).length;
  const bullets = [
    <>
      Starts on <b>Do</b> / <b>Draft</b> / <b>Ask</b> as you set them
      <span className="text-muted">
        {" "}
        — {n("do")} on Do, {n("draft")} on Draft, {n("ask")} on Ask first
      </span>
    </>,
    <>
      First <b>20 real cases</b>: everything comes to you for a quick OK
    </>,
    <>
      Trust grows by action type: after <b>20 correct in a row</b>, I&apos;ll suggest moving it up a level
    </>,
    <>
      You&apos;ll see a <b>daily digest</b>: done · waiting · needs you · what I learned
    </>,
  ];
  return (
    <section className="mx-auto max-w-[640px] px-6 pt-14 pb-24">
      <div className="rounded-2xl border border-line p-8 shadow-sm">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-accent">
          <Check className="h-6 w-6" strokeWidth={2.5} />
        </span>
        <h1 className="mt-5 text-[1.75rem] leading-tight font-semibold tracking-tight">
          {name} is ready to start — supervised.
        </h1>
        <p className="mt-2 text-muted">
          Tested on {cases} cases, {playbook.rules.length} rules in its playbook.
        </p>
        <ul className="mt-6 space-y-3">
          {bullets.map((b, i) => (
            <li key={i} className="flex gap-3 text-[0.9375rem] leading-snug">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/employees"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-accent px-6 text-base font-medium text-white transition-colors hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Back to your AI employees <ArrowRight className="h-4 w-4" />
          </Link>
          <Button variant="secondary" size="lg" onClick={() => downloadMarkdown(playbook)}>
            <Download className="h-4 w-4" /> Download playbook (.md)
          </Button>
        </div>
        <p className="mt-5 text-xs text-faint">This is a simulation: nothing goes live from this prototype.</p>
      </div>
    </section>
  );
}
