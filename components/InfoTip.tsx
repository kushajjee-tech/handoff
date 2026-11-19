"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

const WIDTH = 256;
const GAP = 6;
const EDGE = 8;

/**
 * The one ⓘ used everywhere. Opens on mouse hover and keyboard focus, and pins open on click or tap
 * (hover alone cannot work on a phone). Escape or a press elsewhere closes it. The popover is portalled
 * to the page and placed against the viewport, so no card, table or screen edge can clip it.
 */
export function InfoTip({ text, label = "What does this mean?", className = "" }: { text: string; label?: string; className?: string }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  const open = hover || pinned;

  const place = useCallback(() => {
    const b = btn.current?.getBoundingClientRect();
    if (!b) return;
    const w = Math.min(WIDTH, window.innerWidth - EDGE * 2);
    const h = pop.current?.offsetHeight ?? 96;
    const left = Math.max(EDGE, Math.min(b.left + b.width / 2 - w / 2, window.innerWidth - w - EDGE));
    const below = b.bottom + GAP + h <= window.innerHeight - EDGE;
    setPos({ left, top: below ? b.bottom + GAP : Math.max(EDGE, b.top - GAP - h) });
  }, []);

  // Place after the popover has rendered (so its height is known) and keep it attached on scroll / resize.
  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place, text]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPinned(false);
        setHover(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!btn.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node)) {
        setPinned(false);
        setHover(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <span className={`inline-flex align-middle ${className}`} onClick={(e) => e.stopPropagation()}>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(true)}
        onBlur={() => setHover(false)}
        onClick={() => {
          setPinned((p) => !p);
          setHover(false);
        }}
        className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-faint transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent aria-expanded:text-ink"
      >
        <Info className="h-4 w-4" />
      </button>
      {open &&
        createPortal(
          <span
            ref={pop}
            id={id}
            role="tooltip"
            style={{ position: "fixed", left: pos?.left ?? -9999, top: pos?.top ?? 0, width: Math.min(WIDTH, (typeof window === "undefined" ? WIDTH : window.innerWidth) - EDGE * 2) }}
            className="z-[70] rounded-lg bg-ink px-3 py-2 text-left text-xs leading-snug font-normal tracking-normal whitespace-pre-line normal-case text-white shadow-lg"
          >
            {text}
          </span>,
          document.body,
        )}
    </span>
  );
}

export { INFO } from "@/lib/info";
