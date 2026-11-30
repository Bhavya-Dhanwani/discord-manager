import type { Config } from "@/features/settings/api/config.types";
import { useAction } from "@/shared/hooks/useAction";

export function usePartners(config: Config) {
  const action = useAction();
  const { general } = config;
  const quiet = general.quietLogs as string[];

  return {
    pending: action.isPending,
    posted: (kind: string) => !quiet.includes(kind),
    setPosted: (kind: string, on: boolean) => action.mutate({
      method: "put", url: "/config",
      body: { general: { ...general, quietLogs: on ? quiet.filter((item) => item !== kind) : [...quiet, kind] } },
    }),
  };
}
