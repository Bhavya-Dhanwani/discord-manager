import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addBot, fetchBots, fetchServers, powerBot, removeBot } from "../api/bots.api";

const BOTS = ["bots"] as const;

export function useBots() {
  // polling while a bot is still connecting
  return useQuery({
    queryKey: BOTS,
    queryFn: fetchBots,
    refetchInterval: (query) => (query.state.data?.bots.some((bot) => bot.status === "starting") ? 2000 : false),
  });
}

export function useServers(botId: string, online: boolean) {
  return useQuery({
    queryKey: [...BOTS, botId, "servers"],
    queryFn: () => fetchServers(botId),
    enabled: online,
    // picks up servers the bot is invited to while this page is open
    refetchInterval: 10_000,
  });
}

export function useBotActions() {
  const queries = useQueryClient();
  const onSettled = () => queries.invalidateQueries({ queryKey: BOTS });
  return {
    add: useMutation({ mutationFn: addBot, onSettled }),
    power: useMutation({ mutationFn: ({ id, state }: { id: string; state: "start" | "stop" }) => powerBot(id, state), onSettled }),
    remove: useMutation({ mutationFn: removeBot, onSettled }),
  };
}
