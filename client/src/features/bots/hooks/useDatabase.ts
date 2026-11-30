import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { askConfirm } from "@/shared/utils/dialog";
import { type DatabaseKind, saveDatabase } from "../api/bots.api";
import { DATABASES } from "../state/databases";

/** Adding or removing a database of the owner's own for one kind of data. */
export function useDatabase(botId: string, kind: DatabaseKind) {
  const queries = useQueryClient();
  const [url, setUrl] = useState("");
  const save = useMutation({
    mutationFn: (address: string) => saveDatabase(botId, kind, address),
    onSuccess: () => setUrl(""),
    onSettled: () => queries.invalidateQueries({ queryKey: ["bots"] }),
  });

  return {
    url,
    setUrl,
    pending: save.isPending,
    error: save.error?.message,
    done: save.data?.message,
    save: () => save.mutate(url.trim()),
    remove: async () => {
      if (await askConfirm(DATABASES[kind].leave, "Stop using it")) save.mutate("");
    },
  };
}
