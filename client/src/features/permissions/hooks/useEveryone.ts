import { useConfig } from "@/features/settings/hooks/useConfig";
import { useAction } from "@/shared/hooks/useAction";

export function useEveryone() {
  const config = useConfig();
  const action = useAction();
  const open = config.data?.config.everyone;
  return {
    open,
    pending: action.isPending,
    set: (key: string, on: boolean) => {
      if (!open) return;
      action.mutate({ method: "put", url: "/config", body: { everyone: on ? [...open, key] : open.filter((item) => item !== key) } });
    },
  };
}
