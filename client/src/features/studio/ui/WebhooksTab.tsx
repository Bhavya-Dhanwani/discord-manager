import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { useWebhooks } from "../hooks/useWebhooks";
import { WebhookRow } from "./WebhookRow";

export function WebhooksTab() {
  const hooks = useWebhooks();
  const { draft, setDraft } = hooks;

  return (
    <>
      <Card title="New webhook" hint="An address other apps can post to Discord with.">
        <Load query={hooks.overview}>
          {({ channels }) => (
            <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); hooks.create(); }}>
              <input aria-label="Webhook name" placeholder="Name" required maxLength={80} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              <ChannelSelect channels={channels} kind="text" value={draft.channelId} emptyLabel="Choose a channel" onChange={(channelId) => setDraft({ ...draft, channelId })} />
              <Button type="submit" tone="primary" disabled={!draft.channelId || hooks.pending}>Create</Button>
            </form>
          )}
        </Load>
      </Card>
      <Card title="Webhooks in this server">
        <Load query={hooks.query}>
          {({ webhooks }) => webhooks.length === 0 ? <Empty text="No webhooks yet." /> : (
            <ul className="divide-y divide-line">{webhooks.map((hook) => <WebhookRow key={hook.id} hook={hook} hooks={hooks} />)}</ul>
          )}
        </Load>
      </Card>
    </>
  );
}
