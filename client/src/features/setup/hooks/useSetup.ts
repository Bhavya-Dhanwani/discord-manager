import { useState } from "react";
import type { Config } from "@/features/settings/api/config.types";
import { get } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { askConfirm } from "@/shared/utils/dialog";
import { PACKS } from "../state/packs";

export function useSetup(saved: Config["setup"]) {
  const { overview, path } = useServer();
  const action = useAction();
  const [picked, setPicked] = useState<string[]>(PACKS.filter((pack) => !("off" in pack)).map((pack) => pack.key));
  const [skip, setSkip] = useState(saved.skip);
  const [names, setNames] = useState(saved.names);
  const [startup, setStartup] = useState(saved.startup);
  const [startupImage, setStartupImage] = useState(saved.startupImage);
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [created, setCreated] = useState<string[] | null>(null);
  const without = (list: string[], key: string) => list.filter((item) => item !== key);

  return {
    full: overview.data?.access.full ?? false,
    picked,
    timezone,
    setTimezone,
    startup,
    setStartup,
    startupImage,
    setStartupImage,
    created,
    pending: action.isPending,
    toggle: (key: string, on: boolean) => setPicked((current) => (on ? [...current, key] : without(current, key))),
    wanted: (key: string) => !skip.includes(key),
    want: (key: string, on: boolean) => setSkip((current) => (on ? without(current, key) : [...current, key])),
    nameOf: (key: string) => names[key] ?? "",
    rename: (key: string, name: string) => setNames((current) => ({ ...current, [key]: name })),
    run: async () => {
      if (picked.includes("cleanup")) {
        const { names: doomed } = await get<{ names: string[] }>(`${path}/setup/defaults`);
        if (doomed.length && !(await askConfirm(`Permanently delete ${doomed.join(", ")}? Every message in them is lost.`, "Delete them"))) return;
      }
      if (!(await askConfirm(skip.includes("permissions")
        ? "Create what you switched on? Existing channels are kept and server permissions stay as they are."
        : "Create what you switched on and set permissions? Existing channels are kept; what @everyone may do is replaced.", "Set up", false))) return;
      // an empty box means the usual name
      const chosen = Object.fromEntries(Object.entries(names).filter(([, name]) => name.trim()));
      action.mutate({ method: "post", url: "/setup", body: { packs: picked, timezone, skip, names: chosen, startup, startupImage } }, {
        onSuccess: (answer) => setCreated((answer.data as unknown as { created: string[] }).created),
      });
    },
  };
}
