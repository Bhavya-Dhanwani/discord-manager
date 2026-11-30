import { useState } from "react";
import type { Grant } from "@/features/settings/api/config.types";
import { useAction } from "@/shared/hooks/useAction";

/** Edits which roles and members may use which bot features. */
export function usePermissions(saved: Grant[]) {
  const [grants, setGrants] = useState(saved);
  const [selectedId, setSelectedId] = useState(saved[0]?.targetId ?? "");
  const action = useAction();

  const add = (targetId: string, type: Grant["type"]) => {
    if (!targetId) return;
    if (!grants.some((grant) => grant.targetId === targetId)) setGrants([...grants, { targetId, type, allow: [] }]);
    setSelectedId(targetId);
  };

  return {
    grants,
    selected: grants.find((grant) => grant.targetId === selectedId),
    setSelectedId,
    pending: action.isPending,
    changed: JSON.stringify(grants) !== JSON.stringify(saved),
    addRole: (roleId: string) => add(roleId, "role"),
    addUser: (userId: string) => add(userId, "user"),
    /** Turns one permission, or a whole group of them, on or off. */
    setAllowed: (targetId: string, permissions: string[], on: boolean) =>
      setGrants((current) => current.map((grant) => grant.targetId !== targetId ? grant : {
        ...grant,
        allow: on ? [...new Set([...grant.allow, ...permissions])] : grant.allow.filter((item) => !permissions.includes(item)),
      })),
    remove: (targetId: string) => setGrants((current) => current.filter((grant) => grant.targetId !== targetId)),
    reset: () => setGrants(saved),
    save: () => action.mutate({ method: "put", url: "/config", body: { permissions: grants } }),
  };
}
