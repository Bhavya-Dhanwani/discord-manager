import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";

export interface MemberProfile {
  userId: string;
  name: string;
  profile: { label: string; value: string }[];
}

export function useProfiles() {
  const query = useServerData<{ profiles: MemberProfile[] }>("/profiles");
  const action = useAction();
  return {
    query,
    pending: action.isPending,
    remove: async (item: MemberProfile) => {
      if (await askConfirm(`Delete ${item.name}'s profile?`)) action.mutate({ method: "delete", url: `/profiles/${item.userId}` });
    },
  };
}
