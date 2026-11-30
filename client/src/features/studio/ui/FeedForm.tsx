import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Field } from "@/shared/ui/Field";
import { Load } from "@/shared/ui/Load";
import type { FeedKind } from "../api/studio.types";
import type { useFeeds } from "../hooks/useFeeds";

const KINDS: Record<FeedKind, { label: string; hint: string; link?: string }> = {
  youtube: { label: "YouTube channel", hint: "New videos are announced. Checked every 5 minutes.", link: "Channel link, @handle or ID" },
  rss: { label: "News or blog feed (RSS)", hint: "Works with blogs, GitHub releases, Reddit and any RSS or Atom feed.", link: "Feed link" },
  incoming: { label: "Instagram and other apps", hint: "Instagram does not let bots follow accounts. Make an address here, then have Zapier, Make or IFTTT send new posts to it." },
};

export function FeedForm({ feeds }: { feeds: ReturnType<typeof useFeeds> }) {
  const { draft, set } = feeds;
  const kind = KINDS[draft.kind];

  return (
    <Card title="Connect something" hint={kind.hint}>
      <Load query={feeds.overview}>
        {({ channels }) => (
          <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); feeds.add(); }}>
            <Field label="What to connect">
              <select value={draft.kind} onChange={(event) => set({ kind: event.target.value as FeedKind })}>
                {Object.entries(KINDS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Name"><input required maxLength={60} value={draft.name} onChange={(event) => set({ name: event.target.value })} /></Field>
            {kind.link && <Field label={kind.link}><input required maxLength={500} value={draft.link} onChange={(event) => set({ link: event.target.value })} /></Field>}
            <Field label="Post in"><ChannelSelect channels={channels} kind="text" value={draft.channelId} emptyLabel="Choose a channel" onChange={(channelId) => set({ channelId })} /></Field>
            <Button type="submit" tone="primary" className="self-start" disabled={!draft.channelId || feeds.pending}>Connect</Button>
          </form>
        )}
      </Load>
    </Card>
  );
}
