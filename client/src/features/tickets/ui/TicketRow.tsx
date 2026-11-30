import { Download, ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { formatDateTime, formatRelative } from "@/shared/utils/format";
import { stateOf, type Ticket, type TicketAction } from "../hooks/useTickets";

interface Props {
  ticket: Ticket;
  guildId: string;
  pending: boolean;
  onChange: (id: string, action: TicketAction) => void;
  onDownload: (id: string) => void;
}

const EDGES = { waiting: "border-l-warn", claimed: "border-l-accent", resolved: "border-l-ok", closed: "border-l-danger" };

const BADGES = {
  waiting: "bg-warn/15 text-warn",
  claimed: "bg-accent/15 text-accent-text",
  resolved: "bg-ok/15 text-ok",
  closed: "bg-danger/15 text-danger",
};

export function TicketRow({ ticket, guildId, pending, onChange, onDownload }: Props) {
  const state = stateOf(ticket);
  const actions: TicketAction[] = ticket.threadDeleted ? []
    : ticket.status === "open" ? ["resolve", "close"]
    : ticket.status === "resolved" ? ["reopen", "close"] : ["reopen"];

  return (
    <li className={`flex flex-col gap-3 rounded-xl border border-l-4 border-line bg-surface p-4 ${EDGES[state]}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">#{ticket.number} · {ticket.type ?? "General"}</h3>
          <p className="text-[13px] text-muted">{ticket.userName} · <time title={formatDateTime(ticket.createdAt)}>{formatRelative(ticket.createdAt)}</time></p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold capitalize ${BADGES[state]}`}>{state}</span>
      </div>
      {ticket.subject && <p className="line-clamp-3 break-words rounded-lg bg-raised px-3 py-2 text-[13px]">{ticket.subject}</p>}
      <p className="text-[13px] text-muted">
        {ticket.assigneeName ? `Claimed by ${ticket.assigneeName}` : "Not claimed"}
        {ticket.rating && <span className="ml-2 text-warn">{"★".repeat(ticket.rating)}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {actions.map((action) => (
          <Button key={action} small className="capitalize" disabled={pending} onClick={() => onChange(ticket._id, action)}>{action}</Button>
        ))}
        {ticket.status !== "open" && <Button small onClick={() => onDownload(ticket._id)}><Download size={14} /> Transcript</Button>}
        {!ticket.threadDeleted && <a href={`https://discord.com/channels/${guildId}/${ticket.channelId}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-muted hover:bg-hover hover:text-text">
          <ExternalLink size={14} /> Open
        </a>}
        <Button small tone="ghost" className="ml-auto" aria-label={`Delete ticket ${ticket.number}`} disabled={pending} onClick={() => onChange(ticket._id, "delete")}><Trash2 size={14} /></Button>
      </div>
    </li>
  );
}
