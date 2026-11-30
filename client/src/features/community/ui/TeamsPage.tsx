import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { TeamList } from "./TeamList";

export function TeamsPage() {
  return (
    <Page title="Teams" description="Members build squads with /team in Discord.">
      <Settings sections={["teams"]} />
      <TeamList />
    </Page>
  );
}
