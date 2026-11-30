import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import type { Config } from "../api/config.types";

export function useConfig() {
  return useServerData<{ config: Config }>("/config");
}

/** An editable copy of one settings section, saved as a whole. */
export function useSection<K extends keyof Config>(section: K, saved: Config[K]) {
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  const save = useAction();
  const { key } = useServer();

  // adopting fresh server values when they change, for example after creating a voice starter channel
  if (JSON.stringify(saved) !== JSON.stringify(base)) {
    setBase(saved);
    setDraft(saved);
  }

  return {
    key,
    draft,
    setDraft,
    changed: JSON.stringify(draft) !== JSON.stringify(base),
    pending: save.isPending,
    save: () => save.mutate({ method: "put", url: "/config", body: { [section]: draft } }),
    reset: () => setDraft(base),
  };
}
