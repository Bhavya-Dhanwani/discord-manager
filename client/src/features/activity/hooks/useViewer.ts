import { useState } from "react";
import { type Archive, readArchive } from "../state/archive";

/** An exported JSON file opened again for reading; it never leaves the browser. */
export function useViewer() {
  const [archive, setArchive] = useState<Archive | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const found = (archive?.logs ?? []).filter((log) => `${log.category} ${log.message}`.toLowerCase().includes(search.toLowerCase())).reverse();

  return {
    archive,
    search,
    setSearch,
    error,
    total: found.length,
    shown: found.slice(0, 500).map((log, index) => ({ ...log, _id: String(index) })),
    open: async (file: File | undefined) => {
      if (!file) return;
      const read = readArchive(await file.text());
      setArchive(read);
      setError(read ? "" : "That is not a JSON log file exported from here.");
    },
  };
}
