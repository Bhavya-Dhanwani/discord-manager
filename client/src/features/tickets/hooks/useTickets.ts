import { useState } from "react";
import { get } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { saveFile } from "@/shared/utils/download";
import { toastStore } from "@/shared/utils/toast";
import { askConfirm } from "@/shared/utils/dialog";

export interface Ticket {
  _id: string;
  number: number;
  channelId: string;
  userName: string;
  type?: string;
  subject: string;
  status: "open" | "resolved" | "closed";
  rating?: number;
  threadDeleted?: boolean;
  assigneeName?: string;
  createdAt: string;
}

export type TicketAction = "resolve" | "close" | "reopen" | "delete";
export const FILTERS = ["all", "waiting", "claimed", "resolved", "closed"] as const;
export type Filter = typeof FILTERS[number];

export const stateOf = (ticket: Ticket) => (ticket.status === "open" ? (ticket.assigneeName ? "claimed" : "waiting") : ticket.status);

export function useTickets() {
  const [filter, setFilter] = useState<Filter>("all");
  const { path, guildId } = useServer();
  const query = useServerData<{ tickets: Ticket[]; rating: { average: number; count: number } }>("/tickets");
  const action = useAction();

  return {
    query,
    guildId,
    filter,
    setFilter,
    pending: action.isPending,
    download: (id: string) =>
      get<{ number: number; text: string }>(`${path}/tickets/${id}/transcript`).then(
        ({ number, text }) => saveFile(`ticket-${number}.txt`, text),
        (error: Error) => toastStore.show(error.message, true),
      ),
    change: async (id: string, ticketAction: TicketAction) => {
      if (ticketAction === "delete" && !(await askConfirm("Delete this ticket thread and its messages?"))) return;
      action.mutate({ method: "patch", url: `/tickets/${id}`, body: { action: ticketAction } });
    },
  };
}

export function useTicketPanel() {
  const [channelId, setChannelId] = useState("");
  const { overview } = useServer();
  const action = useAction();
  return {
    overview,
    channelId,
    setChannelId,
    pending: action.isPending,
    post: () => action.mutate({ method: "post", url: "/tickets/panel", body: { channelId } }),
  };
}
