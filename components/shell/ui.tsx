"use client";
import Link from "next/link";
import { InfoTip } from "@/components/InfoTip";

/** Every shell page shares one centred width. */
export function Page({ children }: { children?: React.ReactNode; wide?: boolean }) {
  return <div className="mx-auto w-full max-w-[1120px] px-6 pt-8 pb-16">{children}</div>;
}

export function PageHeader({
  title,
  info,
  action,
}: {
  title: string;
  /** Helper text lives in an ⓘ next to the title, not in a caption under it. */
  info?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-1.5 text-2xl font-semibold tracking-tight">
          {title}
          {info && <InfoTip text={info} label={`About ${title}`} />}
        </h1>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  text,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  text: string;
  action?: { label: string; href?: string; onClick?: () => void };
}) {
  const cls =
    "mt-4 inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-12 text-center">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-soft text-muted">
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-3 max-w-sm text-muted">{text}</p>
      {action &&
        (action.href ? (
          <Link href={action.href} className={cls}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={cls}>
            {action.label}
          </button>
        ))}
    </div>
  );
}

export const card = "rounded-xl border border-line bg-white";

export function Dot({ tone }: { tone: "red" | "amber" | "green" | "grey" }) {
  const c = { red: "bg-red-500", amber: "bg-amber-500", green: "bg-emerald-500", grey: "bg-gray-300" }[tone];
  return <span className={`inline-block h-2 w-2 rounded-full ${c}`} />;
}
