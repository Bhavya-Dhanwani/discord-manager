import { useServer } from "@/shared/hooks/useServer";
import type { LogEntry } from "@/shared/api/server.api";
import { ActivityList } from "@/shared/ui/ActivityList";
import { Card } from "@/shared/ui/Card";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { Tabs } from "@/shared/ui/Tabs";
import { useActivity } from "../hooks/useActivity";
import { ArchiveCard } from "./ArchiveCard";
import { ViewerCard } from "./ViewerCard";

export function ActivityPage() {
  const activity = useActivity();
  const { overview } = useServer();

  return (
    <Page title="Activity" description="Everything the bot has seen and done in the last 90 days.">
      <ArchiveCard canClear={Boolean(overview.data?.access.owner)} />
      <Tabs tabs={activity.filters} active={activity.filter} onChange={activity.setFilter} />
      <Card>
        <Load query={activity.query}>{({ logs }: { logs: LogEntry[] }) => <ActivityList logs={logs} />}</Load>
      </Card>
      <ViewerCard />
    </Page>
  );
}
