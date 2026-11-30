import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { get } from "@/shared/api/axiosClient";
import { useServer } from "./useServer";

/** Reads one resource of the open server. */
export function useServerData<T>(url: string, params?: Record<string, string>) {
  const { path, key } = useServer();
  return useQuery({
    queryKey: [...key, url, params],
    queryFn: () => get<T>(`${path}${url}`, params),
    placeholderData: keepPreviousData,
  });
}
