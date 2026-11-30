import { useState } from "react";
import { send } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";
import { toastStore } from "@/shared/utils/toast";
import type { Webhook } from "../api/studio.types";

export function useWebhooks() {
  const { overview, path } = useServer();
  const query = useServerData<{ webhooks: Webhook[] }>("/studio/webhooks");
  const action = useAction();
  const [draft, setDraft] = useState({ channelId: "", name: "" });
  const [shown, setShown] = useState<{ id: string; url: string } | null>(null);

  return {
    overview,
    query,
    draft,
    setDraft,
    shown,
    pending: action.isPending,
    create: () => action.mutate({ method: "post", url: "/studio/webhooks", body: draft }, { onSuccess: () => setDraft({ channelId: "", name: "" }) }),
    reveal: (id: string) => send<{ url: string }>("post", `${path}/studio/webhooks/${id}/url`).then(
      ({ data }) => setShown({ id, url: data.url }),
      (error: Error) => toastStore.show(error.message, true),
    ),
    remove: async (hook: Webhook) => {
      if (await askConfirm(`Delete the webhook ${hook.name}? Anything using it stops working.`)) action.mutate({ method: "delete", url: `/studio/webhooks/${hook.id}` });
    },
  };
}
