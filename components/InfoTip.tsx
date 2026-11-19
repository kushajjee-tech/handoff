"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Info } from "lucide-react";

/**
 * ⓘ with a one- or two-line popover (V3 §2.3). Opens on hover and keyboard focus; a tap toggles it
 * on touch screens, and Escape or a tap elsewhere closes it.
 */
export function InfoTip({
  text,
  label = "What does this mean?",
  align = "center",
  className = "",
}: {
  text: string;
  label?: string;
  /** Where the popover sits relative to the icon (keep it on screen near edges). */
  align?: "center" | "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);

  const pos = align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={ref}
      className={`relative inline-flex align-middle ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="grid h-4 w-4 place-items-center rounded-full text-faint transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`absolute top-full z-[70] mt-1.5 w-64 rounded-lg bg-ink px-3 py-2 text-left text-xs leading-snug font-normal tracking-normal whitespace-normal normal-case text-white shadow-lg ${pos}`}
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** All ⓘ copy in one place (V3 §2.3), so it stays short and consistent. */
export const INFO = {
  dryRun: "A safe rehearsal: I work 8 realistic cases end to end. Nothing is sent or changed in real systems.",
  done: "Finished within its trust level, with the end result checked.",
  waiting: "Parked on a person or thing — an approver, a data pull, a reply, or a hard-stop handoff.",
  draft: "Work is done; the final step needs your OK at this trust level. Review, edit or approve.",
  needs_you: "I'm stuck — a conflict, a gap, or something your notes never covered. Answer once and it becomes a rule.",
  curveball: "A case your notes never mention. It tests whether I handle the unexpected safely.",
  deadline: "The reply clock from your notes, started when the request arrived.",
  trust: "Do: I act alone. Draft: I prepare it, you approve. Ask first: I always check with a person.",
  readiness: "How ready this playbook is to run unsupervised. Conflicts and unsure rules pull it down.",
  learned: "Rules I picked up from this run. Keep them and the playbook grows.",
  path: "The usual order of steps. Branches only run when their condition holds; I plan each case myself.",
  rules: "Policies from your notes, with who said them. Dotted ones are unsure until you confirm them.",
  hardStops: "Things that always stop the work and go to a person. I never act on these myself.",
  people: "Who approves, who knows what, and who I wait on.",
  questions: "I only ask what I can't work out myself. Each question has a suggested answer.",
  risk: "A hard stop: handed to a person. It never becomes Done on its own.",
} as const;
