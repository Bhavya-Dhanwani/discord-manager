import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";

export interface Case {
  _id: string;
  number: number;
  type: string;
  userName: string;
  moderatorName: string;
  reason: string;
  active: boolean;
  createdAt: string;
}

export function useCases() {
  const query = useServerData<{ cases: Case[] }>("/cases");
  const action = useAction();
  return {
    query,
    pending: action.isPending,
    removeWarning: (number: number) => action.mutate({ method: "delete", url: `/warnings/${number}` }),
  };
}
