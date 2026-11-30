import { useState } from "react";
import type { MemberName } from "./useMemberNames";
import { useServerData } from "./useServerData";

/** Looking members up by name as it is typed. */
export function useMemberSearch() {
  const [search, setSearch] = useState("");
  const query = useServerData<{ members: MemberName[] }>("/member-names", { q: search.trim() });
  const found = search.trim() ? query.data?.members ?? [] : [];
  // someone who left or was banned cannot be found by name, so their id is still accepted
  const typedId = /^\d{17,20}$/.test(search.trim()) && !found.length ? search.trim() : "";
  return { search, setSearch, found, typedId, empty: Boolean(search.trim()) && !query.isFetching && !found.length && !typedId };
}
