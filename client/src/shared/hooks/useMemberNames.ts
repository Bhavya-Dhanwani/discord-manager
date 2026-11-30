import { useServerData } from "./useServerData";

export interface MemberName {
  id: string;
  name: string;
  tag: string;
  avatarUrl: string;
}

/** The names behind stored member ids; someone who left is simply missing. */
export function useMemberNames(ids: string[]) {
  const query = useServerData<{ members: MemberName[] }>("/member-names", { ids: ids.join(",") });
  const found = ids.length ? query.data?.members ?? [] : [];
  return (id: string) => found.find((member) => member.id === id)?.name ?? `Left the server (${id})`;
}
