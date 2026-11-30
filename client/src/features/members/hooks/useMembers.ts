import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { send } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface Member {
  id: string;
  name: string;
  tag: string;
  avatarUrl: string;
  bot: boolean;
  roleIds: string[];
  inVoice: boolean;
  timedOut: boolean;
  createdAt: number;
}

export function useMembers() {
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const query = useServerData<{ members: Member[] }>("/members", { q: useDeferredValue(search.trim()) });
  const list = query.data?.members ?? [];

  return {
    query,
    search,
    setSearch,
    openId,
    setOpenId,
    open: list.find((member) => member.id === openId),
    picked,
    pick: (id: string, on: boolean) => setPicked((current) => (on ? [...current, id] : current.filter((item) => item !== id))),
    pickAll: (on: boolean) => setPicked(on ? list.map((member) => member.id) : []),
  };
}

/** Gives or takes roles, for one person or many at once. */
export function useRoleChanges() {
  const { path, key } = useServer();
  const queries = useQueryClient();
  const bulk = useMutation({
    mutationFn: async ({ memberIds, roleId, give }: { memberIds: string[]; roleId: string; give: boolean }) => {
      let done = 0;
      let failure = "";
      // one at a time, as Discord limits how fast roles can change
      for (const memberId of memberIds) {
        await send(give ? "put" : "delete", `${path}/members/${memberId}/roles/${roleId}`).then(() => done++, (error: Error) => { failure = error.message; });
      }
      if (!done) throw new Error(failure);
      const what = give ? "Role given" : "Role removed";
      return { message: memberIds.length === 1 ? what : `${what} for ${done} of ${memberIds.length} members` };
    },
    onSettled: () => queries.invalidateQueries({ queryKey: key }),
  });
  return { pending: bulk.isPending, change: (memberIds: string[], roleId: string, give: boolean) => bulk.mutate({ memberIds, roleId, give }) };
}

export function useMemberActions(memberId: string) {
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState(10);
  const action = useAction();

  return {
    reason,
    setReason,
    minutes,
    setMinutes,
    pending: action.isPending,
    run: async (name: string) => {
      if (["kick", "ban", "softban", "quarantine"].includes(name) && !(await askConfirm(`Really ${name} this member?`, "Yes, do it"))) return;
      action.mutate({ method: "post", url: `/members/${memberId}/actions`, body: { action: name, reason, minutes } });
    },
  };
}
