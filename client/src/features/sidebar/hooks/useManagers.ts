import type { Grant } from "@/features/settings/api/config.types";
import { useConfig } from "@/features/settings/hooks/useConfig";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";

const KEY = "sidebar.manage";

/** The roles allowed to arrange the member list with /sidebar. */
export function useManagers() {
  const { overview } = useServer();
  const config = useConfig();
  const action = useAction();
  const access = overview.data?.access;
  const grants = config.data?.config.permissions;
  const chosen = (grants ?? []).filter((grant) => grant.type === "role" && grant.allow.includes(KEY)).map((grant) => grant.targetId);

  return {
    // handing out permissions needs access to Bot permissions, which sharing may not include
    open: Boolean(grants) && Boolean(access && (access.full || access.areas.permissions === "manage")),
    chosen,
    pending: action.isPending,
    set: (roleIds: string[]) => {
      if (!grants) return;
      const kept: Grant[] = grants.map((grant) => (grant.type !== "role" ? grant : {
        ...grant,
        allow: [...grant.allow.filter((key) => key !== KEY), ...(roleIds.includes(grant.targetId) ? [KEY] : [])],
      }));
      const added: Grant[] = roleIds.filter((id) => !grants.some((grant) => grant.targetId === id)).map((targetId) => ({ targetId, type: "role", allow: [KEY] }));
      action.mutate({ method: "put", url: "/config", body: { permissions: [...kept, ...added].filter((grant) => grant.allow.length) } });
    },
  };
}
