import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import type { SidebarRole } from "./useSidebar";

// Discord's "no colour" is stored as black
const NONE = "#000000";

/** The name, colour and icon of one role while they are being edited. */
export function useRoleStyle(role: SidebarRole, done: () => void) {
  const action = useAction();
  const [look, setLook] = useState({ name: role.name, color: role.color, icon: role.icon });

  return {
    look,
    plain: look.color === NONE,
    set: (change: Partial<typeof look>) => setLook({ ...look, ...change }),
    clearColor: () => setLook({ ...look, color: NONE }),
    pending: action.isPending,
    save: () => action.mutate({ method: "patch", url: `/sidebar/roles/${role.id}`, body: look }, { onSuccess: done }),
  };
}
