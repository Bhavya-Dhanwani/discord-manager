import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface WickCheck {
  key: string;
  label: string;
  ok: boolean;
  help: string;
  fix?: "admin" | "allow" | "trust" | "channel" | "button";
}

// the two fixes that hand Wick more power are confirmed first
const WARNINGS: Partial<Record<string, string>> = {
  admin: "Give Wick's role Administrator? It will be able to do anything in the server.",
  trust: "Trust Wick? This bot's anti-nuke will no longer stop it, however much it removes or changes.",
};

export function useWick() {
  const query = useServerData<{ present: boolean; checks: WickCheck[] }>("/wick");
  const action = useAction();

  return {
    query,
    pending: action.isPending,
    fix: async (fix: NonNullable<WickCheck["fix"]>) => {
      const warning = WARNINGS[fix];
      if (warning && !(await askConfirm(warning, "Yes", false))) return;
      action.mutate({ method: "post", url: "/wick", body: { fix } });
    },
  };
}
