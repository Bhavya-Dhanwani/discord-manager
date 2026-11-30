import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { useFeeds } from "../hooks/useFeeds";
import { FeedForm } from "./FeedForm";
import { FeedRow } from "./FeedRow";
import { SecretLink } from "./SecretLink";

export function ConnectionsTab() {
  const feeds = useFeeds();

  return (
    <>
      <FeedForm feeds={feeds} />
      {feeds.address && (
        <Card title="Your incoming address" hint='Have the other app send a POST with any of: content, title, description, url, image. It is shown only now.'>
          <SecretLink value={feeds.address} />
        </Card>
      )}
      <Card title="Connections">
        <Load query={feeds.query}>
          {({ feeds: items }) => items.length === 0 ? <Empty text="Nothing connected yet." /> : (
            <ul className="divide-y divide-line">{items.map((feed) => <FeedRow key={feed._id} feed={feed} feeds={feeds} />)}</ul>
          )}
        </Load>
      </Card>
    </>
  );
}
