import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { useChannelEmoji } from "../hooks/useChannelEmoji";

const PICKS = ["🦢", "🪐", "💫", "🎟️", "📁", "📢", "💬", "📖", "🔊", "🤖", "🎮", "⭐"];

/** The emoji shown in front of a channel's name. */
export function ChannelEmoji({ channelId, category }: { channelId: string; category: boolean }) {
  const form = useChannelEmoji(channelId);

  return (
    <Card title={category ? "Emoji for the whole category" : "Name emoji"} hint={category ? "Applies to this category and every channel in it. Discord allows two renames in ten minutes." : "Shown in front of the name, such as 🦢｜rules. Discord allows two renames in ten minutes."}>
      <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); form.apply(); }}>
        <div className="flex flex-wrap gap-1.5">
          {PICKS.map((emoji) => (
            <button key={emoji} type="button" aria-label={`Use ${emoji}`} aria-pressed={form.emoji === emoji} onClick={() => form.setEmoji(emoji)} className={`size-9 rounded-lg text-lg ring-1 ring-inset ${form.emoji === emoji ? "bg-accent/20 ring-accent" : "ring-line hover:bg-hover"}`}>{emoji}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Emoji" placeholder="Or type one" maxLength={16} className="!w-36" value={form.emoji} onChange={(event) => form.setEmoji(event.target.value.trim())} />
          <Button type="submit" tone="primary" disabled={!form.emoji || form.pending}>Set emoji</Button>
          <Button disabled={form.pending} onClick={form.remove}>Remove emoji</Button>
        </div>
      </form>
    </Card>
  );
}
