import type { Config } from "@/features/settings/api/config.types";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { askConfirm } from "@/shared/utils/dialog";

/** The bot id inside whatever was pasted: the id itself or an invite link. */
export const botId = (text: string) => /(?:client_id=|^\s*)(\d{17,20})(?!\d)/.exec(text)?.[1] ?? "";

export function useAddBot(security: Config["security"]) {
  const { guildId } = useServer();
  const action = useAction();
  const allowed = security.allowedBotIds as string[];

  return {
    pending: action.isPending,
    allowed: (id: string) => allowed.includes(id),
    inviteUrl: (id: string, permissions: string) => `https://discord.com/oauth2/authorize?client_id=${id}&scope=bot+applications.commands&permissions=${permissions}&guild_id=${guildId}&disable_guild_select=true`,
    // bot protection would remove a newcomer that is not on this list
    allow: async (id: string, name: string) => {
      if (!(await askConfirm(`Let ${name} (ID ${id}) join? Bot protection will stop removing it.`, "Allow", false))) return;
      action.mutate({ method: "put", url: "/config", body: { security: { ...security, allowedBotIds: [...allowed, id] } } });
    },
  };
}
