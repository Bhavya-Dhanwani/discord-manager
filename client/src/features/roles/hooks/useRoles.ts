import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface Role {
  id: string;
  name: string;
  color: string;
  hoist: boolean;
  mentionable: boolean;
  permissions: string[];
  editable: boolean;
  memberCount: number;
}

export type RoleDraft = Pick<Role, "name" | "color" | "hoist" | "mentionable" | "permissions">;

export const NEW_ROLE: RoleDraft = { name: "New role", color: "#5b66f4", hoist: false, mentionable: false, permissions: [] };

/** What an ordinary member needs: read, write, react, share and talk. Nothing that moderates. */
const MEMBER_ROLE: RoleDraft = {
  name: "Member",
  color: "#3ecf8e",
  hoist: false,
  mentionable: false,
  permissions: [
    "ViewChannel", "SendMessages", "SendMessagesInThreads", "CreatePublicThreads", "ReadMessageHistory", "AddReactions",
    "EmbedLinks", "AttachFiles", "UseExternalEmojis", "UseExternalStickers", "SendVoiceMessages", "SendPolls",
    "UseApplicationCommands", "ChangeNickname", "CreateInstantInvite", "Connect", "Speak", "Stream", "UseVAD",
    "UseSoundboard", "RequestToSpeak",
  ],
};

export function useRoles() {
  // "new" while creating, otherwise the id of the open role
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const query = useServerData<{ roles: Role[] }>("/roles");
  const action = useAction();
  const roles = query.data?.roles ?? [];

  return {
    query,
    search,
    setSearch,
    shown: roles.filter((role) => role.name.toLowerCase().includes(search.toLowerCase())),
    selectedId,
    setSelectedId,
    selected: roles.find((role) => role.id === selectedId),
    moving: action.isPending,
    createMember: () => action.mutate({ method: "post", url: "/roles", body: MEMBER_ROLE }),
    /** The order of the roles the bot may move, top first. */
    reorder: (roleIds: string[]) => action.mutate({ method: "put", url: "/order/roles", body: { roleIds } }),
    movable: roles.filter((role) => role.editable && role.name !== "@everyone").map((role) => role.id),
    move: (id: string, direction: "up" | "down") => action.mutate({ method: "post", url: `/roles/${id}/move`, body: { direction } }),
  };
}

const draftOf = (role: RoleDraft): RoleDraft => ({
  name: role.name,
  color: role.color,
  hoist: role.hoist,
  mentionable: role.mentionable,
  permissions: role.permissions,
});

export function useRoleEditor(id: string, saved: RoleDraft, close: () => void) {
  const [draft, setDraft] = useState(() => draftOf(saved));
  const action = useAction();
  const isNew = id === "new";

  return {
    draft,
    isNew,
    pending: action.isPending,
    changed: isNew || JSON.stringify(draft) !== JSON.stringify(draftOf(saved)),
    set: (change: Partial<RoleDraft>) => setDraft((current) => ({ ...current, ...change })),
    setPermission: (permission: string, on: boolean) => setDraft((current) => ({
      ...current,
      permissions: on ? [...current.permissions, permission] : current.permissions.filter((item) => item !== permission),
    })),
    reset: () => (isNew ? close() : setDraft(draftOf(saved))),
    save: () => action.mutate(
      { method: isNew ? "post" : "patch", url: isNew ? "/roles" : `/roles/${id}`, body: draft },
      { onSuccess: () => { if (isNew) close(); } },
    ),
    remove: () => {
      void askConfirm(`Delete the role ${saved.name}? This cannot be undone.`).then((yes) => { if (yes) action.mutate({ method: "delete", url: `/roles/${id}` }, { onSuccess: close }); });
    },
  };
}
