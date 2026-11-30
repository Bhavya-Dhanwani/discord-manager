import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface Overwrite {
  id: string;
  type: "role" | "member";
  name: string;
  allow: string[];
  deny: string[];
}

export interface Channel {
  id: string;
  name: string;
  type: "text" | "voice" | "category" | "announcement" | "forum" | "stage";
  parentId: string | null;
  topic: string;
  overwrites: Overwrite[];
}

/** The permissions people usually change on a channel. */
export const CHANNEL_PERMISSIONS = [
  "ViewChannel", "SendMessages", "ReadMessageHistory", "AttachFiles", "EmbedLinks", "AddReactions",
  "MentionEveryone", "ManageMessages", "ManageChannels", "CreatePublicThreads", "SendMessagesInThreads", "UseApplicationCommands",
  "Connect", "Speak", "Stream", "UseVAD", "MuteMembers", "MoveMembers", "DeafenMembers",
  "SendVoiceMessages", "SendPolls", "UseExternalEmojis", "UseExternalStickers", "CreatePrivateThreads", "UseSoundboard", "UseExternalSounds", "UseEmbeddedActivities",
];

export function useChannels() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // what the new channel form starts with
  const [preset, setPreset] = useState({ type: "text", parentId: "" });
  const query = useServerData<{ channels: Channel[] }>("/channels");
  const channels = query.data?.channels ?? [];
  const categories = channels.filter((channel) => channel.type === "category");
  // channels listed under their category, uncategorised ones first
  const ordered = [
    ...channels.filter((channel) => channel.type !== "category" && !channel.parentId),
    ...categories.flatMap((category) => [category, ...channels.filter((channel) => channel.parentId === category.id)]),
  ];
  const action = useAction();

  /** Saves a drag: a channel dropped on a category, or beside a channel inside one, joins it. */
  const reorder = (ids: string[], movedId: string, targetId: string) => {
    const find = (id: string) => channels.find((channel) => channel.id === id)!;
    const moved = find(movedId);
    const target = find(targetId);
    const parentOf = (channel: Channel) => {
      if (channel.id !== movedId) return channel.parentId ?? "";
      if (moved.type === "category") return "";
      return target.type === "category" ? target.id : target.parentId ?? "";
    };
    action.mutate({ method: "put", url: "/order/channels", body: { channels: ids.map((id) => ({ id, parentId: parentOf(find(id)) })) } });
  };

  return {
    query, ordered, categories, reorder, moving: action.isPending, selectedId, setSelectedId, preset,
    startNew: (type = "text", parentId = "") => { setPreset({ type, parentId }); setSelectedId("new"); },
    selected: channels.find((channel) => channel.id === selectedId),
  };
}

export function useNewChannel(preset: { type: string; parentId: string }) {
  const [draft, setDraft] = useState({ name: "", topic: "", hidden: false, ...preset });
  const { overview } = useServer();
  const action = useAction();
  return {
    overview,
    draft,
    pending: action.isPending,
    set: (change: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...change })),
    create: () => action.mutate({ method: "post", url: "/channels", body: draft }, { onSuccess: () => setDraft((current) => ({ ...current, name: "" })) }),
  };
}

export function useChannelEditor(channel: Channel, close: () => void) {
  const [draft, setDraft] = useState({ name: channel.name, parentId: channel.parentId ?? "", topic: channel.topic });
  const { overview, guildId } = useServer();
  const action = useAction();
  const url = `/channels/${channel.id}`;
  const saved = { name: channel.name, parentId: channel.parentId ?? "", topic: channel.topic };
  return {
    overview,
    guildId,
    draft,
    changed: JSON.stringify(draft) !== JSON.stringify(saved),
    reset: () => setDraft(saved),
    pending: action.isPending,
    set: (change: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...change })),
    save: () => action.mutate({ method: "patch", url, body: draft }),
    remove: () => {
      void askConfirm(`Delete ${channel.name}? Its messages are lost forever.`).then((yes) => { if (yes) action.mutate({ method: "delete", url }, { onSuccess: close }); });
    },
    setPermission: (target: Pick<Overwrite, "id" | "type">, permission: string, value: boolean | null) =>
      action.mutate({ method: "put", url: `${url}/permissions/${target.id}`, body: { type: target.type, permissions: { [permission]: value } } }),
    addRole: (roleId: string) =>
      action.mutate({ method: "put", url: `${url}/permissions/${roleId}`, body: { type: "role", permissions: {} } }),
    removeTarget: (targetId: string) => action.mutate({ method: "delete", url: `${url}/permissions/${targetId}` }),
  };
}
