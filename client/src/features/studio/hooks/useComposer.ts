import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm, askText } from "@/shared/utils/dialog";
import { NEW_DESIGN, type Design, type Posted, type Template } from "../api/studio.types";

/** The message being designed, where it goes, and the messages already in that channel. */
export function useComposer() {
  const { overview } = useServer();
  const [channelId, setChannelId] = useState("");
  const [design, setDesign] = useState<Design>(NEW_DESIGN);
  const [editing, setEditing] = useState<string | null>(null);
  const [as, setAs] = useState({ name: "", avatarUrl: "" });
  const [pings, setPings] = useState(false);
  const history = useServerData<{ messages: Posted[] }>(channelId ? `/studio/channels/${channelId}/messages` : "/studio/templates");
  const templates = useServerData<{ templates: Template[] }>("/studio/templates");
  const action = useAction();
  const url = `/studio/channels/${channelId}/messages`;
  const clear = () => { setDesign(NEW_DESIGN); setEditing(null); };

  return {
    overview,
    channelId,
    // a message being edited belongs to its channel
    setChannelId: (id: string) => { setChannelId(id); setEditing(null); },
    design,
    setDesign,
    editing,
    as,
    setAs,
    pings,
    setPings,
    history,
    messages: channelId ? history.data?.messages : undefined,
    templates: templates.data?.templates ?? [],
    pending: action.isPending,
    ready: Boolean(channelId) && Boolean(design.content.trim() || design.embeds.length),
    clear,
    load: (message: Design) => { setDesign(message); setEditing(null); },
    edit: (message: Posted) => { setDesign(message.design); setEditing(message.id); window.scrollTo({ top: 0, behavior: "smooth" }); },
    send: () => action.mutate(
      editing ? { method: "patch", url: `${url}/${editing}`, body: { message: design, pings } } : { method: "post", url, body: { message: design, pings, as } },
      { onSuccess: clear },
    ),
    remove: async (id: string) => {
      if (await askConfirm("Delete this message from Discord?")) action.mutate({ method: "delete", url: `${url}/${id}` }, { onSuccess: () => { if (editing === id) clear(); } });
    },
    save: async () => {
      const name = await askText("Name this saved message", "");
      if (name) action.mutate({ method: "put", url: "/studio/templates", body: { name, message: design } });
    },
    forget: (id: string) => action.mutate({ method: "delete", url: `/studio/templates/${id}` }),
  };
}

export type Composer = ReturnType<typeof useComposer>;
