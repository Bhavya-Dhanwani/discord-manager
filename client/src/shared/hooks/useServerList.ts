import { useQuery } from "@tanstack/react-query";
import { get } from "@/shared/api/axiosClient";

export interface ServerSummary {
  id: string;
  name: string;
  iconUrl: string | null;
  memberCount: number;
}

/** The servers one bot is in. */
export function useServerList(botId: string) {
  return useQuery({ queryKey: ["servers", botId], queryFn: () => get<{ guilds: ServerSummary[] }>(`/bots/${botId}/guilds`) });
}
