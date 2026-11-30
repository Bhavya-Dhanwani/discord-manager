import { useConfig } from "@/features/settings/hooks/useConfig";
import { useAction } from "@/shared/hooks/useAction";
import { askConfirm } from "@/shared/utils/dialog";

export function useResetRules() {
  const config = useConfig();
  const action = useAction();
  const rules = config.data?.config.rules;
  return {
    ready: Boolean(rules) && !action.isPending,
    run: async () => {
      if (!rules || !(await askConfirm("Replace your rules with the template? Your own wording is lost.", "Reset"))) return;
      // sending only where they were posted lets the server fill in everything else
      const { channelId, messageIds } = rules;
      action.mutate({ method: "put", url: "/config", body: { rules: { channelId, messageIds } } }, { onSuccess: () => window.location.reload() });
    },
  };
}
