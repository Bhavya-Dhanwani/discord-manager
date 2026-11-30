import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface SidebarRole {
  id: string;
  name: string;
  color: string;
  icon: string;
  shown: boolean;
  memberCount: number;
  changeable: boolean;
}

export interface SidebarMember {
  id: string;
  name: string;
  avatarUrl: string;
  bot: boolean;
  roleIds: string[];
}

interface SidebarData {
  roles: SidebarRole[];
  members: SidebarMember[];
  total: number;
  icons: boolean;
}

/** The member list as it is being edited, kept until saved. */
export function useSidebar() {
  const query = useServerData<SidebarData>("/sidebar");
  const action = useAction();
  const saved = query.data?.roles ?? [];
  // the roles shown separately, top first; null while nothing was changed
  const [draft, setDraft] = useState<string[] | null>(null);
  const before = saved.filter((role) => role.shown).map((role) => role.id);
  const order = draft ?? before;
  const byId = new Map(saved.map((role) => [role.id, role]));
  const shown = order.flatMap((id) => byId.get(id) ?? []);
  const changed = draft !== null && JSON.stringify(draft) !== JSON.stringify(before);
  // the order Discord would give these roles with nothing moved
  const natural = saved.filter((role) => order.includes(role.id)).map((role) => role.id);
  const moved = JSON.stringify(natural) !== JSON.stringify(order);

  return {
    query,
    roles: saved,
    members: query.data?.members ?? [],
    total: query.data?.total ?? 0,
    icons: query.data?.icons ?? false,
    shown,
    hidden: saved.filter((role) => !order.includes(role.id)),
    changed,
    pending: action.isPending,
    show: (id: string) => {
      // a newly shown role starts where the role list already has it
      const at = saved.findIndex((role) => role.id === id);
      const index = order.findIndex((other) => saved.findIndex((role) => role.id === other) > at);
      setDraft(index < 0 ? [...order, id] : [...order.slice(0, index), id, ...order.slice(index)]);
    },
    hide: (id: string) => setDraft(order.filter((other) => other !== id)),
    move: (from: number, to: number) => {
      if (to < 0 || to >= order.length || from === to) return;
      const next = [...order];
      next.splice(to, 0, ...next.splice(from, 1));
      setDraft(next);
    },
    reset: () => setDraft(null),
    save: async () => {
      if (moved && !(await askConfirm("Reordering moves these roles in the role list, which also changes who outranks whom. Save it?", "Save", false))) return;
      const changes = saved.filter((role) => role.shown !== order.includes(role.id)).map((role) => ({ roleId: role.id, shown: !role.shown }));
      action.mutate({ method: "put", url: "/sidebar", body: { shown: changes, order: moved ? order : [] } }, { onSuccess: () => setDraft(null) });
    },
  };
}
