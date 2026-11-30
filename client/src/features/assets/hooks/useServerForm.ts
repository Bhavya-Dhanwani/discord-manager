import { useState } from "react";
import { useAssetActions, type Assets } from "./useAssets";

const draftOf = (server: Assets["server"]) => ({
  name: server.name,
  description: server.description,
  verificationLevel: server.verificationLevel,
  systemChannelId: server.systemChannelId ?? "",
  afkChannelId: server.afkChannelId ?? "",
});

/** The editable server details; only what changed is sent. */
export function useServerForm(server: Assets["server"]) {
  const [draft, setDraft] = useState(() => draftOf(server));
  const actions = useAssetActions();
  const saved = draftOf(server);
  const changes = Object.entries(draft).filter(([key, value]) => value !== saved[key as keyof typeof saved]);

  return {
    draft,
    set: (change: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...change })),
    changed: changes.length > 0,
    pending: actions.pending,
    reset: () => setDraft(saved),
    // an empty channel choice means "none"
    save: () => actions.saveServer(Object.fromEntries(changes.map(([key, value]) => [key, key.endsWith("ChannelId") && !value ? null : value]))),
  };
}
