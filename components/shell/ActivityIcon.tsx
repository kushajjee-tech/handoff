import { BookOpen, CheckCircle2, GraduationCap, Hand, MessageSquareReply, Play, Plug, Sparkles, TrendingUp, UserPlus } from "lucide-react";
import type { ActivityEvent } from "@/lib/org";

const MAP: Record<ActivityEvent["kind"], { Icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  built: { Icon: BookOpen, cls: "bg-accent-soft text-accent" },
  answered: { Icon: MessageSquareReply, cls: "bg-sky-50 text-sky-700" },
  taught: { Icon: GraduationCap, cls: "bg-violet-50 text-violet-700" },
  kept: { Icon: Sparkles, cls: "bg-violet-50 text-violet-700" },
  approved: { Icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-700" },
  run: { Icon: Play, cls: "bg-gray-100 text-gray-600" },
  handoff: { Icon: Hand, cls: "bg-emerald-50 text-emerald-700" },
  connected: { Icon: Plug, cls: "bg-amber-50 text-amber-700" },
  trust: { Icon: TrendingUp, cls: "bg-blue-50 text-blue-700" },
  created: { Icon: UserPlus, cls: "bg-gray-100 text-gray-600" },
};

export function ActivityIcon({ kind }: { kind: ActivityEvent["kind"] }) {
  const { Icon, cls } = MAP[kind];
  return (
    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${cls}`}>
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}
