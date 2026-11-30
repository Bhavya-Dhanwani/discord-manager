import { Button } from "@/shared/ui/Button";
import { Switch } from "@/shared/ui/Switch";
import { formatRelative } from "@/shared/utils/format";
import type { Feed } from "../api/studio.types";
import type { useFeeds } from "../hooks/useFeeds";

const KIND = { youtube: "YouTube", rss: "Feed", incoming: "Incoming" };

export function FeedRow({ feed, feeds }: { feed: Feed; feeds: ReturnType<typeof useFeeds> }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{feed.name} <span className="rounded bg-raised px-1.5 text-[11px] font-semibold text-muted">{KIND[feed.kind]}</span></p>
        <p className={`text-[13px] ${feed.error ? "text-danger" : "text-muted"}`}>
          {feed.error || (feed.checkedAt ? `Checked ${formatRelative(feed.checkedAt)}` : "Waiting for messages")}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Switch label={`${feed.name} on`} checked={feed.enabled} disabled={feeds.pending} onChange={(on) => feeds.toggle(feed, on)} />
        <Button small tone="danger" disabled={feeds.pending} onClick={() => feeds.remove(feed)}>Remove</Button>
      </div>
    </li>
  );
}
