import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";

export function useChannelEmoji(channelId: string) {
  const [emoji, setEmoji] = useState("");
  const action = useAction();
  const send = (value: string) => action.mutate({ method: "put", url: `/channels/${channelId}/emoji`, body: { emoji: value } }, { onSuccess: () => setEmoji("") });
  return { emoji, setEmoji, pending: action.isPending, apply: () => send(emoji), remove: () => send("") };
}
