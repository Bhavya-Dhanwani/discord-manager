import { usePostButton } from "@/shared/hooks/usePostButton";
import { Button } from "./Button";
import { Card } from "./Card";
import { ChannelSelect } from "./ChannelSelect";
import { Load } from "./Load";

/** Sends one of the bot's button messages to a chosen channel. */
export function PostButtonCard({ title, hint, url, label = "Post button" }: { title: string; hint: string; url: string; label?: string }) {
  const panel = usePostButton(url);

  return (
    <Card title={title} hint={hint}>
      <Load query={panel.overview}>
        {({ channels }) => (
          <div className="flex flex-col gap-3 sm:flex-row">
            <ChannelSelect channels={channels} kind="text" value={panel.channelId} emptyLabel="Choose a channel" onChange={panel.setChannelId} />
            <Button tone="primary" className="whitespace-nowrap" disabled={!panel.channelId || panel.pending} onClick={panel.post}>{label}</Button>
          </div>
        )}
      </Load>
    </Card>
  );
}
