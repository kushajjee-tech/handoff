"use client";
import { Braces, Download } from "lucide-react";
import type { Playbook } from "@/lib/types";
import { copyJSON, downloadMarkdown } from "@/lib/export";

/** Quiet export actions: Download playbook (.md) · Copy JSON. */
export function ExportButtons({ playbook, onCopied }: { playbook: Playbook; onCopied: (ok: boolean) => void }) {
  const cls =
    "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted transition-colors hover:bg-soft hover:text-ink";
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={cls} onClick={() => downloadMarkdown(playbook)}>
        <Download className="h-4 w-4" /> Download playbook (.md)
      </button>
      <button
        type="button"
        className={cls}
        onClick={() => copyJSON(playbook).then(() => onCopied(true), () => onCopied(false))}
      >
        <Braces className="h-4 w-4" /> Copy JSON
      </button>
    </div>
  );
}
