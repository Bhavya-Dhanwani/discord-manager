import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";

export function useEmojiImport() {
  const [codes, setCodes] = useState("");
  const action = useAction();
  return {
    codes,
    setCodes,
    pending: action.isPending,
    run: () => action.mutate({ method: "post", url: "/assets/emojis/import", body: { codes } }, { onSuccess: () => setCodes("") }),
  };
}
