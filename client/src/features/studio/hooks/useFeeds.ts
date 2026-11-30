import { useState } from "react";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";
import type { Feed, FeedKind } from "../api/studio.types";

const EMPTY = { kind: "youtube" as FeedKind, name: "", link: "", channelId: "" };

export function useFeeds() {
  const { overview } = useServer();
  const query = useServerData<{ feeds: Feed[] }>("/studio/feeds");
  const action = useAction();
  const [draft, setDraft] = useState(EMPTY);
  const [address, setAddress] = useState("");

  return {
    overview,
    query,
    draft,
    set: (change: Partial<typeof EMPTY>) => setDraft((current) => ({ ...current, ...change })),
    address,
    pending: action.isPending,
    add: () => action.mutate({ method: "post", url: "/studio/feeds", body: draft }, {
      onSuccess: (answer) => {
        const path = (answer.data as { path?: string } | null)?.path;
        setAddress(path ? `${window.location.origin}${path}` : "");
        setDraft(EMPTY);
      },
    }),
    toggle: (feed: Feed, enabled: boolean) => action.mutate({ method: "patch", url: `/studio/feeds/${feed._id}`, body: { enabled } }),
    remove: async (feed: Feed) => {
      if (await askConfirm(`Remove the connection ${feed.name}?`, "Remove")) action.mutate({ method: "delete", url: `/studio/feeds/${feed._id}` });
    },
  };
}
