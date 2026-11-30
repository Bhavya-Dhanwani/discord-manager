import { Button } from "@/shared/ui/Button";
import type { Webhook } from "../api/studio.types";
import type { useWebhooks } from "../hooks/useWebhooks";
import { SecretLink } from "./SecretLink";

export function WebhookRow({ hook, hooks }: { hook: Webhook; hooks: ReturnType<typeof useWebhooks> }) {
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{hook.name}</p>
          <p className="text-[13px] text-muted">#{hook.channel}{hook.creator && ` · made by ${hook.creator}`}</p>
        </div>
        <div className="flex gap-2">
          {hook.hasUrl && <Button small onClick={() => hooks.reveal(hook.id)}>Show address</Button>}
          <Button small tone="danger" disabled={hooks.pending} onClick={() => hooks.remove(hook)}>Delete</Button>
        </div>
      </div>
      {hooks.shown?.id === hook.id && <SecretLink value={hooks.shown.url} />}
    </li>
  );
}
