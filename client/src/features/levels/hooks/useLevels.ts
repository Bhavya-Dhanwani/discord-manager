import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface Ranked {
  userId: string;
  name: string;
  xp: number;
  level: number;
  messages: number;
  voiceMinutes: number;
}

export interface Account {
  id: string;
  name: string;
  tag: string;
  createdAt: number;
  joinedAt: number | null;
}

export const BOARDS = ["XP", "Messages", "Voice time"] as const;
const BOARD_KEYS = { XP: "xp", Messages: "messages", "Voice time": "voiceMinutes" };

export function useLeaderboard() {
  const [by, setBy] = useState<typeof BOARDS[number]>("XP");
  const query = useServerData<{ members: Ranked[] }>("/leaderboard", { by: BOARD_KEYS[by] });
  const action = useAction();
  return {
    by,
    setBy,
    query,
    pending: action.isPending,
    reset: () => {
      void askConfirm("Reset everyone's XP? This cannot be undone.", "Reset").then((yes) => { if (yes) action.mutate({ method: "delete", url: "/leaderboard" }); });
    },
  };
}

export function useAccounts() {
  const [order, setOrder] = useState<"oldest" | "newest">("oldest");
  const query = useServerData<{ accounts: Account[] }>("/accounts", { order });
  return { order, setOrder, query };
}
