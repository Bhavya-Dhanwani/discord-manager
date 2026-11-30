import { useState } from "react";
import type { LogEntry } from "@/shared/api/server.api";
import { useServerData } from "@/shared/hooks/useServerData";

const FILTERS = ["all", "moderation", "security", "voice", "tickets", "members", "messages", "dashboard"] as const;

export function useActivity() {
  const [filter, setFilter] = useState<typeof FILTERS[number]>("all");
  const query = useServerData<{ logs: LogEntry[] }>("/activity", { category: filter === "all" ? "" : filter });
  return { filters: FILTERS, filter, setFilter, query };
}
