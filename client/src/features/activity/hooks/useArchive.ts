import { useState } from "react";
import { get } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";
import { type Archive, archiveHtml } from "../state/archive";

function save(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Exporting the log to a file, and clearing what was exported. */
export function useArchive() {
  const { path } = useServer();
  const storage = useServerData<{ count: number; bytes: number }>("/activity/storage");
  const action = useAction();
  const [exported, setExported] = useState<{ through: string; count: number; more: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return {
    storage,
    exported,
    error,
    pending: busy || action.isPending,
    download: async (format: "html" | "json") => {
      setBusy(true);
      setError("");
      try {
        const data = await get<Archive & { more: boolean }>(`${path}/activity/export`);
        const last = data.logs.at(-1);
        if (!last) return setError("There is nothing to export yet.");
        const name = `logs-${last.createdAt.slice(0, 10)}.${format}`;
        const archive = { server: data.server, logs: data.logs };
        if (format === "html") save(name, archiveHtml(archive), "text/html");
        else save(name, JSON.stringify(archive, null, 2), "application/json");
        setExported({ through: last.createdAt, count: data.logs.length, more: data.more });
      } catch (failure) {
        setError((failure as Error).message);
      } finally {
        setBusy(false);
      }
    },
    clear: async () => {
      if (!exported || !(await askConfirm(`Delete the ${exported.count} exported log entries? Check the file opens first. This cannot be undone.`, "Delete"))) return;
      action.mutate({ method: "delete", url: `/activity?before=${encodeURIComponent(exported.through)}` }, { onSuccess: () => setExported(null) });
    },
  };
}
