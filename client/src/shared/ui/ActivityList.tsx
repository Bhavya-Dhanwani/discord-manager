import { Gavel, LayoutDashboard, type LucideIcon, MessageSquare, Mic, ShieldAlert, Ticket, UserRound } from "lucide-react";
import type { LogEntry } from "@/shared/api/server.api";
import { formatDateTime, formatRelative } from "@/shared/utils/format";
import { Empty } from "./Empty";

const STYLES: Record<string, [LucideIcon, string]> = {
  moderation: [Gavel, "bg-danger/15 text-danger"],
  security: [ShieldAlert, "bg-warn/15 text-warn"],
  voice: [Mic, "bg-accent/15 text-accent-text"],
  tickets: [Ticket, "bg-ok/15 text-ok"],
  members: [UserRound, "bg-hover text-muted"],
  messages: [MessageSquare, "bg-cyan-500/15 text-cyan-300"],
  dashboard: [LayoutDashboard, "bg-fuchsia-500/15 text-fuchsia-300"],
};

export function ActivityList({ logs }: { logs: LogEntry[] }) {
  if (!logs.length) return <Empty text="Nothing has happened yet." />;
  return (
    <ul className="flex flex-col">
      {logs.map((log) => {
        const [Icon, tone] = STYLES[log.category] ?? STYLES.members;
        return (
          <li key={log._id} className="flex items-start gap-3 py-2.5">
            <span title={log.category} className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon aria-label={log.category} size={15} /></span>
            <span className="min-w-0 flex-1">
              <span className="block whitespace-pre-wrap break-words text-[13.5px]">{log.message.replace(/<[@#]&?(\d+)>/g, "@$1")}</span>
              <time title={formatDateTime(log.createdAt)} className="text-[12px] text-muted">{formatRelative(log.createdAt)}</time>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
