import { useDeferredValue, useState } from "react";
import type { Member } from "@/features/members/hooks/useMembers";
import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";

/** Who holds a role, plus a search to give it to more people. */
export function useRoleMembers(roleId: string) {
  const [search, setSearch] = useState("");
  const term = useDeferredValue(search.trim());
  const holders = useServerData<{ members: Member[] }>("/members", { role: roleId });
  const found = useServerData<{ members: Member[] }>("/members", { q: term });
  const action = useAction();

  return {
    search,
    setSearch,
    holders,
    candidates: term ? (found.data?.members ?? []).filter((member) => !member.roleIds.includes(roleId)).slice(0, 8) : [],
    pending: action.isPending,
    set: (memberId: string, give: boolean) =>
      action.mutate({ method: give ? "put" : "delete", url: `/members/${memberId}/roles/${roleId}` }),
  };
}
