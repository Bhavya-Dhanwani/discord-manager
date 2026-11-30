import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";

export interface Account {
  id: string;
  name: string;
  avatarUrl: string;
  banned: boolean;
  createdAt: number;
}

export interface Suspect {
  score: number;
  reasons: string[];
  accounts: Account[];
}

export interface Decision {
  id: string;
  by: string;
  accounts: Account[];
}

export function useAlts() {
  const query = useServerData<{ suspects: Suspect[]; linked: Decision[]; cleared: Decision[] }>("/alts");
  const action = useAction();
  const [pair, setPair] = useState({ first: "", second: "" });

  const decide = (first: string, second: string, status: "linked" | "cleared") =>
    action.mutate({ method: "put", url: "/alts", body: { first, second, status } }, { onSuccess: () => setPair({ first: "", second: "" }) });

  return {
    query,
    pair,
    setPair,
    decide,
    pending: action.isPending,
    forget: (id: string) => action.mutate({ method: "delete", url: `/alts/${id}` }),
  };
}
