import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Method } from "axios";
import { send } from "@/shared/api/axiosClient";
import { useServer } from "./useServer";

export interface ServerRequest {
  method: Method;
  url: string;
  body?: object;
}

/** Changes something in the open server, then reloads that server's data. */
export function useAction() {
  const { path, key } = useServer();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ method, url, body }: ServerRequest) => send(method, `${path}${url}`, body),
    onSettled: () => queries.invalidateQueries({ queryKey: key }),
  });
}
