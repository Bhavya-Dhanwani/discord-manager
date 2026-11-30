import { useState } from "react";
import { useAction } from "./useAction";
import { useServer } from "./useServer";

export function usePostButton(url: string) {
  const [channelId, setChannelId] = useState("");
  const { overview } = useServer();
  const action = useAction();
  return {
    overview,
    channelId,
    setChannelId,
    pending: action.isPending,
    post: () => action.mutate({ method: "post", url, body: { channelId } }),
  };
}
