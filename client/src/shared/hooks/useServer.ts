import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { fetchOverview } from "@/shared/api/server.api";

/** The server currently open in the dashboard: its API path, cache key and pick lists. */
export function useServer() {
  const { botId, guildId } = useParams() as { botId: string; guildId: string };
  const path = `/bots/${botId}/guilds/${guildId}`;
  const key = ["server", botId, guildId] as const;
  const overview = useQuery({ queryKey: [...key, "overview"], queryFn: () => fetchOverview(path) });
  return { botId, guildId, path, key, overview };
}
