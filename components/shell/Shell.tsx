"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Check, ChevronsUpDown, CircleHelp, House, Inbox, Menu, PanelLeftClose, PanelLeftOpen, Play, UserRound, X } from "lucide-react";
import { Tour } from "@/components/Tour";
import { V2Provider } from "@/components/V2";
import { ME, attentionSummary, inboxItems } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

type Icon = React.ComponentType<{ className?: string }>;
/** Three places, no more: the front door, the employees, and what needs a decision. */
const NAV: { href: string; label: string; icon: Icon; match: (p: string) => boolean }[] = [
  { href: "/", label: "Home", icon: House, match: (p) => p === "/" },
  { href: "/employees", label: "AI employees", icon: Bot, match: (p) => p === "/employees" || p.startsWith("/employee/") },
  { href: "/inbox", label: "Needs you", icon: Inbox, match: (p) => p === "/inbox" },
];

const PAGE_TITLE: Record<string, string> = {
  "/": "Home",
  "/employees": "AI employees",
  "/inbox": "Needs you",
  "/account": "Account",
};

const SIDEBAR_KEY = "handoff:sidebar";

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const snap = useOrg(pathname);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "collapsed");
    } catch {}
  }, []);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, c ? "open" : "collapsed");
      } catch {}
      return !c;
    });

  // Close the mobile drawer whenever the page changes.
  useEffect(() => setDrawer(false), [pathname]);

  // The tour opens and closes the mobile drawer so it can point at the sidebar on a phone.
  useEffect(() => {
    const onDrawer = (e: Event) => setDrawer(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener("handoff:drawer", onDrawer);
    return () => window.removeEventListener("handoff:drawer", onDrawer);
  }, []);

  // One count for the badge, the Needs-you page and every tab count.
  const badge = snap ? attentionSummary(inboxItems(snap.org, snap.flows)).total : 0;
  const title = pathname.startsWith("/employee/") ? "AI employees" : (PAGE_TITLE[pathname] ?? "Handoff");

  const sidebar = (inDrawer: boolean) => (
    <SidebarBody inDrawer={inDrawer} compact={collapsed && !inDrawer} pathname={pathname} badge={badge} onNavigate={() => setDrawer(false)} />
  );

  return (
    <V2Provider>
    <div className="shell flex min-h-screen" data-collapsed={collapsed}>
      {/* Desktop sidebar */}
      <aside
        aria-label="Main navigation"
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-soft transition-[width] duration-150 lg:flex"
        style={{ width: "var(--sidebar-w)" }}
      >
        {sidebar(false)}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[55] lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawer(false)} />
          <aside aria-label="Main navigation" className="absolute inset-y-0 left-0 flex w-[272px] max-w-[85vw] flex-col bg-soft shadow-xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
              className="absolute top-3.5 right-3 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-ink"
            >
              <X className="h-4.5 w-4.5" />
            </button>
            {sidebar(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setDrawer(true)}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleCollapsed}
            className="hidden h-8 w-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink lg:grid"
          >
            {collapsed ? <PanelLeftOpen className="h-4.5 w-4.5" /> : <PanelLeftClose className="h-4.5 w-4.5" />}
          </button>
          <span className="truncate text-sm font-medium">{title}</span>
        </header>

        {/* On a phone the sidebar (and its simulation note) is a closed drawer: keep the note in sight. */}
        <p className="border-b border-line bg-soft px-4 py-1 text-xs text-faint lg:hidden">Prototype · sample data is simulated</p>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <Tour />
    </div>
    </V2Provider>
  );
}

function SidebarBody({
  inDrawer,
  compact,
  pathname,
  badge,
  onNavigate,
}: {
  inDrawer: boolean;
  compact: boolean;
  pathname: string;
  badge: number;
  onNavigate: () => void;
}) {
  return (
    <>
      <div className={`flex h-14 shrink-0 items-center ${compact ? "justify-center" : inDrawer ? "pr-14 pl-2" : "px-2"}`}>
        <WorkspaceMenu compact={compact} />
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
        {NAV.map((n) => {
          const active = n.match(pathname);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNavigate}
              title={compact ? n.label : undefined}
              aria-current={active ? "page" : undefined}
              data-tour={n.href === "/inbox" ? "needs-you" : undefined}
              className={`relative flex h-9 items-center gap-2.5 rounded-lg text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                compact ? "justify-center" : "px-2.5"
              } ${active ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-white hover:text-ink"}`}
            >
              <n.icon className="h-4.5 w-4.5 shrink-0" />
              {!compact && <span className="truncate">{n.label}</span>}
              {n.href === "/inbox" && badge > 0 && (
                <span
                  className={
                    compact
                      ? "absolute top-1 right-2 h-2 w-2 rounded-full bg-amber-500"
                      : "ml-auto rounded-full bg-amber-100 px-1.5 text-xs font-medium text-amber-800"
                  }
                >
                  {compact ? "" : badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-line px-2 py-2">
        <AvatarMenu compact={compact} pathname={pathname} onNavigate={onNavigate} />
        {!compact && <p className="mt-1 px-2.5 pb-1 text-xs leading-snug text-faint">Prototype · sample data is simulated</p>}
      </div>
    </>
  );
}

/** Closes a popover on Escape or a click outside it. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

/** The single workspace, in a small familiar menu. No switching: there is only one. */
function WorkspaceMenu({ compact }: { compact: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={compact ? ME.workspace : undefined}
        className={`flex h-10 w-full items-center gap-2.5 rounded-lg hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
          compact ? "justify-center" : "px-2"
        }`}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent text-sm font-semibold text-white">N</span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1 truncate text-left text-sm font-semibold">{ME.workspace}</span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-faint" />
          </>
        )}
      </button>
      {open && (
        <div role="menu" className="absolute top-11 left-0 z-50 w-64 rounded-xl border border-line bg-white p-1.5 shadow-lg">
          <div role="menuitem" aria-current="true" className="flex h-10 items-center gap-2.5 rounded-lg bg-soft px-2">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-xs font-semibold text-white">N</span>
            <span className="flex-1 text-sm font-medium">{ME.workspace}</span>
            <Check className="h-4 w-4 text-accent" />
          </div>
          <p className="px-2 pt-2 pb-1 text-xs text-faint">Prototype · one workspace</p>
        </div>
      )}
    </div>
  );
}

/** Name and role, with the two places a person expects behind an avatar: Account and How it works. */
function AvatarMenu({ compact, pathname, onNavigate }: { compact: boolean; pathname: string; onNavigate: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const item =
    "flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm hover:bg-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

  const howItWorks = () => {
    close();
    onNavigate();
    if (pathname === "/") document.getElementById("how-it-works")?.scrollIntoView({ block: "start" });
    else {
      router.push("/#how-it-works");
      // Home may not be mounted yet: wait for the row, then bring it into view.
      let tries = 0;
      const t = setInterval(() => {
        const el = document.getElementById("how-it-works");
        if (el || ++tries > 20) {
          clearInterval(t);
          el?.scrollIntoView({ block: "start" });
        }
      }, 100);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={compact ? `${ME.name} · ${ME.role}` : undefined}
        className={`flex h-10 w-full items-center gap-2.5 rounded-lg hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
          compact ? "justify-center" : "px-2.5"
        }`}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent ring-1 ring-accent/20">
          {ME.initials}
        </span>
        {!compact && <span className="min-w-0 flex-1 truncate text-left text-sm font-medium">{ME.name}</span>}
      </button>
      {open && (
        <div role="menu" className={`absolute bottom-12 z-50 w-60 rounded-xl border border-line bg-white p-1.5 shadow-lg ${compact ? "left-2" : "left-0"}`}>
          <div className="px-2 pt-1.5 pb-2">
            <div className="text-sm font-medium">{ME.name}</div>
            <div className="text-xs text-muted">{ME.role}</div>
          </div>
          <div className="border-t border-line pt-1">
            <Link
              href="/account"
              role="menuitem"
              onClick={() => {
                close();
                onNavigate();
              }}
              className={item}
            >
              <UserRound className="h-4 w-4 text-muted" /> Account
            </Link>
            <button type="button" role="menuitem" onClick={howItWorks} className={item}>
              <CircleHelp className="h-4 w-4 text-muted" /> How it works
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onNavigate();
                window.dispatchEvent(new Event("handoff:tour"));
              }}
              className={item}
            >
              <Play className="h-4 w-4 text-muted" /> Take the tour
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
