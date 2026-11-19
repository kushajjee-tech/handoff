"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BookOpen,
  Bot,
  Check,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plug,
  Plus,
  Search,
  Settings,
  User,
  X,
} from "lucide-react";
import { Toast, type ToastMsg } from "@/components/Toast";
import { ShellContext } from "@/components/shell/ui";
import { ME, ago, inboxItems } from "@/lib/org";
import { LEVEL_LABEL, suggestionsFor } from "@/lib/autonomy";
import { openLabel, questionCounts } from "@/lib/readiness";
import { useOrg, type OrgSnapshot } from "@/lib/useOrg";

type Icon = React.ComponentType<{ className?: string }>;
const NAV: { href: string; label: string; icon: Icon; match: (p: string) => boolean }[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, match: (p) => p === "/" },
  { href: "/employees", label: "AI employees", icon: Bot, match: (p) => p === "/employees" || p.startsWith("/employee/") },
  { href: "/inbox", label: "Inbox", icon: Inbox, match: (p) => p === "/inbox" },
  { href: "/runs", label: "Runs", icon: Play, match: (p) => p === "/runs" },
  { href: "/briefings", label: "Briefings", icon: FileText, match: (p) => p === "/briefings" },
  { href: "/playbooks", label: "Playbooks", icon: BookOpen, match: (p) => p === "/playbooks" },
  { href: "/integrations", label: "Integrations", icon: Plug, match: (p) => p === "/integrations" },
  { href: "/activity", label: "Activity log", icon: History, match: (p) => p === "/activity" },
  { href: "/settings", label: "Settings", icon: Settings, match: (p) => p === "/settings" },
];

const PAGE_TITLE: Record<string, string> = {
  "/": "Overview",
  "/employees": "AI employees",
  "/inbox": "Inbox",
  "/runs": "Runs",
  "/briefings": "Briefings",
  "/playbooks": "Playbooks",
  "/integrations": "Integrations",
  "/activity": "Activity log",
  "/settings": "Settings",
  "/profile": "Profile",
};

interface Notice {
  id: string;
  title: string;
  sub: string;
  at: number;
  href: string;
}

/** Notifications come from the same data as the cards, Runs and Inbox, so the numbers always agree. */
function buildNotifications(snap: OrgSnapshot | null): Notice[] {
  if (!snap) return [];
  const out: Notice[] = [];
  for (const e of snap.org.employees) {
    const f = snap.flows[e.id];
    const pb = f?.playbook;
    if (!pb) continue;
    const { conflicts } = questionCounts(pb);
    if (conflicts > 0) {
      out.push({
        id: `conflict:${e.id}:${conflicts}`,
        title: `${e.name} has ${conflicts} ${conflicts === 1 ? "conflict" : "conflicts"} waiting for your call`,
        sub: openLabel(pb),
        at: e.updatedAt,
        href: `/employee/${e.id}?step=playbook`,
      });
    }
    const run = snap.org.runs.filter((r) => r.employeeId === e.id && !r.seeded).sort((a, b) => b.at - a.at)[0];
    if (run) {
      out.push({
        id: `run:${run.id}`,
        title: `${e.name} finished a dry run`,
        sub: `${run.done} done · ${run.waiting} waiting · ${run.draft} draft · ${run.needs} needs you`,
        at: run.at,
        href: `/employee/${e.id}?step=dryrun`,
      });
    }
    for (const g of suggestionsFor(e, pb)) {
      out.push({
        id: `sugg:${e.id}:${g.trustId}`,
        title: `${e.name} suggests moving “${g.action}” to ${LEVEL_LABEL[g.to]}`,
        sub: "20 correct in a row with no edits",
        at: e.handedOffAt ?? e.updatedAt,
        href: `/employee/${e.id}?tab=trust`,
      });
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 3);
}

const SIDEBAR_KEY = "handoff:sidebar";
const NOTIF_KEY = "handoff:notif-read";

function useOutside(open: boolean, close: () => void) {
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

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const snap = useOrg(pathname);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [read, setRead] = useState<string[]>([]);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "collapsed");
      setRead(JSON.parse(localStorage.getItem(NOTIF_KEY) ?? "[]"));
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

  // ⌘K / Ctrl+K opens the (empty) command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const soon = useCallback((text?: string) => setToast({ text: text ?? "Not in this prototype — coming soon", ms: 3500 }), []);
  const hideToast = useCallback(() => setToast(null), []);
  const ctx = useMemo(() => ({ soon }), [soon]);

  const inbox = snap ? inboxItems(snap.org, snap.flows).length : 0;
  const notices = buildNotifications(snap);
  const unread = notices.filter((n) => !read.includes(n.id)).length;
  const markAllRead = () => {
    const ids = [...new Set([...read, ...notices.map((n) => n.id)])];
    setRead(ids);
    try {
      localStorage.setItem(NOTIF_KEY, JSON.stringify(ids));
    } catch {}
  };

  const helpAndTour = () => {
    setDrawer(false);
    if (pathname.startsWith("/employee/")) window.dispatchEvent(new Event("handoff:tour"));
    else router.push("/employee/new?tour=1");
  };

  // Breadcrumb: the employee page shows its own name as the title, so the trail stops at "AI employees".
  const crumbs: { label: string; href?: string }[] = pathname.startsWith("/employee/")
    ? [{ label: "AI employees", href: "/employees" }]
    : [{ label: PAGE_TITLE[pathname] ?? "Handoff" }];

  const sidebar = (inDrawer: boolean) => (
    <SidebarBody
      inDrawer={inDrawer}
      compact={collapsed && !inDrawer}
      pathname={pathname}
      inbox={inbox}
      onHelp={helpAndTour}
      onSoon={soon}
      onNavigate={() => setDrawer(false)}
    />
  );

  return (
    <ShellContext.Provider value={ctx}>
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

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {crumbs.map((c, i) => (
                <span key={i} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint" />}
                  {c.href ? (
                    <Link href={c.href} className="truncate text-muted hover:text-ink">
                      {c.label}
                    </Link>
                  ) : (
                    <span className="truncate font-medium">{c.label}</span>
                  )}
                </span>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPalette(true)}
                aria-label="Search"
                className="hidden h-9 w-64 items-center gap-2 rounded-lg border border-line bg-soft px-3 text-sm text-faint hover:border-gray-300 sm:flex"
              >
                <Search className="h-4 w-4" />
                <span className="flex-1 text-left">Search…</span>
                <kbd className="rounded border border-line bg-white px-1.5 py-px text-[0.6875rem] font-medium text-muted">⌘K</kbd>
              </button>
              <button
                type="button"
                onClick={() => setPalette(true)}
                aria-label="Search"
                className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink sm:hidden"
              >
                <Search className="h-4.5 w-4.5" />
              </button>
              <Notifications notices={notices} read={read} unread={unread} onRead={markAllRead} onOpen={(h) => router.push(h)} />
            </div>
          </header>

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>

      {palette && <Palette onClose={() => setPalette(false)} />}
      <TourInvite pathname={pathname} onStart={() => router.push("/employee/new?tour=1")} />
      <Toast msg={toast} onDone={hideToast} />
    </ShellContext.Provider>
  );
}

/* ---------- Sidebar ---------- */

function SidebarBody({
  inDrawer,
  compact,
  pathname,
  inbox,
  onHelp,
  onSoon,
  onNavigate,
}: {
  inDrawer: boolean;
  compact: boolean;
  pathname: string;
  inbox: number;
  onHelp: () => void;
  onSoon: (t?: string) => void;
  onNavigate: () => void;
}) {
  return (
    <>
      <div className={`flex h-14 shrink-0 items-center ${compact ? "justify-center" : inDrawer ? "pr-14 pl-3" : "px-3"}`}>
        <WorkspaceSwitcher compact={compact} onSoon={onSoon} />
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
              className={`relative flex h-9 items-center gap-2.5 rounded-lg text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                compact ? "justify-center" : "px-2.5"
              } ${active ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-white hover:text-ink"}`}
            >
              <n.icon className="h-4.5 w-4.5 shrink-0" />
              {!compact && <span className="truncate">{n.label}</span>}
              {n.href === "/inbox" && inbox > 0 && (
                <span
                  className={
                    compact
                      ? "absolute top-1 right-2 h-2 w-2 rounded-full bg-amber-500"
                      : "ml-auto rounded-full bg-amber-100 px-1.5 text-xs font-medium text-amber-800"
                  }
                >
                  {compact ? "" : inbox}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-line px-2 py-2">
        <button
          type="button"
          onClick={onHelp}
          title={compact ? "Help & tour" : undefined}
          className={`flex h-9 w-full items-center gap-2.5 rounded-lg text-sm text-muted transition-colors hover:bg-white hover:text-ink ${
            compact ? "justify-center" : "px-2.5"
          }`}
        >
          <CircleHelp className="h-4.5 w-4.5 shrink-0" />
          {!compact && "Help & tour"}
        </button>
        <ProfileMenu compact={compact} onSoon={onSoon} onNavigate={onNavigate} />
      </div>
    </>
  );
}

function WorkspaceSwitcher({ compact, onSoon }: { compact: boolean; onSoon: (t?: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside(open, close);
  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={compact ? ME.workspace : undefined}
        className={`flex h-10 w-full items-center gap-2.5 rounded-lg text-left hover:bg-white ${compact ? "justify-center" : "px-2"}`}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent text-sm font-semibold text-white">N</span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm leading-tight font-semibold">{ME.workspace}</span>
              <span className="block text-xs leading-tight text-faint">Handoff workspace</span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-faint" />
          </>
        )}
      </button>
      {open && (
        <div role="menu" className="absolute top-11 left-0 z-50 w-60 rounded-xl border border-line bg-white p-1.5 shadow-lg">
          <div className="px-2 py-1 text-xs font-medium text-faint">Workspaces</div>
          <button type="button" role="menuitem" onClick={close} className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm hover:bg-soft">
            <span className="grid h-5 w-5 place-items-center rounded bg-accent text-[0.6875rem] font-semibold text-white">N</span>
            <span className="flex-1 text-left">{ME.workspace}</span>
            <Check className="h-4 w-4 text-accent" />
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              onSoon();
            }}
            className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-soft hover:text-ink"
          >
            <Plus className="h-4 w-4" /> New workspace
          </button>
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ compact, onSoon, onNavigate }: { compact: boolean; onSoon: (t?: string) => void; onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside(open, close);
  const item = "flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm text-ink hover:bg-soft";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={compact ? `${ME.name} · ${ME.role}` : undefined}
        className={`flex h-11 w-full items-center gap-2.5 rounded-lg text-left hover:bg-white ${compact ? "justify-center" : "px-2"}`}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent ring-1 ring-accent/20">
          {ME.initials}
        </span>
        {!compact && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm leading-tight font-medium">{ME.name}</span>
            <span className="block truncate text-xs leading-tight text-faint">{ME.role}</span>
          </span>
        )}
      </button>
      {open && (
        <div role="menu" className={`absolute bottom-12 z-50 w-52 rounded-xl border border-line bg-white p-1.5 shadow-lg ${compact ? "left-2" : "left-0"}`}>
          <Link
            href="/profile"
            role="menuitem"
            onClick={() => {
              close();
              onNavigate();
            }}
            className={item}
          >
            <User className="h-4 w-4 text-muted" /> Profile
          </Link>
          <Link
            href="/settings"
            role="menuitem"
            onClick={() => {
              close();
              onNavigate();
            }}
            className={item}
          >
            <Settings className="h-4 w-4 text-muted" /> Preferences
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              onSoon();
            }}
            className={item}
          >
            <LogOut className="h-4 w-4 text-muted" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Top bar pieces ---------- */

function Notifications({
  notices,
  read,
  unread,
  onRead,
  onOpen,
}: {
  notices: Notice[];
  read: string[];
  unread: number;
  onRead: () => void;
  onOpen: (href: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside(open, close);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-[340px] max-w-[calc(100vw-32px)] overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-sm font-medium">Notifications</span>
            <button type="button" onClick={onRead} disabled={unread === 0} className="text-xs text-accent hover:underline disabled:text-faint disabled:no-underline">
              Mark all read
            </button>
          </div>
          <ul>
            {notices.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">You’re all caught up.</li>}
            {notices.map((n) => (
              <li key={n.id} className="border-b border-line last:border-0">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    onOpen(n.href);
                  }}
                  className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-soft"
                >
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${read.includes(n.id) ? "bg-transparent" : "bg-accent"}`} />
                  <span className="min-w-0">
                    <span className="block text-sm leading-snug font-medium">{n.title}</span>
                    <span className="block text-xs leading-snug text-muted">{n.sub}</span>
                    <span className="mt-0.5 block text-xs text-faint">{ago(n.at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/30 px-4 pt-[14vh]" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Command palette"
        className="w-full max-w-[560px] overflow-hidden rounded-xl border border-line bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search className="h-4.5 w-4.5 text-faint" />
          <input autoFocus placeholder="Search employees, cases, rules…" className="h-12 flex-1 bg-transparent text-[0.9375rem] outline-none placeholder:text-faint" />
          <kbd className="rounded border border-line bg-soft px-1.5 py-px text-[0.6875rem] font-medium text-muted">Esc</kbd>
        </div>
        <div className="px-4 py-10 text-center">
          <p className="font-medium">Search coming soon</p>
          <p className="mt-1 text-sm text-muted">Soon you’ll jump to any employee, case or rule from here.</p>
        </div>
      </div>
    </div>
  );
}

/** A new visitor, wherever they land, is offered the tour from step 1 (it starts on the "new job" screen). */
function TourInvite({ pathname, onStart }: { pathname: string; onStart: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let unseen = false;
    try {
      unseen = !localStorage.getItem("handoff:tour-seen");
    } catch {}
    if (!unseen || pathname === "/employee/new") return setShow(false);
    const t = setTimeout(() => setShow(true), 1200);
    return () => clearTimeout(t);
  }, [pathname]);
  if (!show) return null;
  const dismiss = () => {
    try {
      localStorage.setItem("handoff:tour-seen", JSON.stringify(["landing", "playbook", "dryrun"]));
    } catch {}
    setShow(false);
  };
  return (
    <div role="dialog" aria-label="Product tour" className="fixed right-4 bottom-4 z-[65] w-[320px] max-w-[calc(100vw-32px)] rounded-xl border border-line bg-white p-4 shadow-xl">
      <div className="font-semibold">New here?</div>
      <p className="mt-1 text-sm text-muted">Take the 30-second tour: explain a job, fill the gaps, run it on real-looking cases.</p>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={dismiss} className="text-sm text-muted hover:text-ink">
          Not now
        </button>
        <button
          type="button"
          onClick={() => {
            setShow(false);
            onStart();
          }}
          className="inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-dark"
        >
          Start the tour
        </button>
      </div>
    </div>
  );
}
