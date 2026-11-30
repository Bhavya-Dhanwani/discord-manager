import { Page } from "@/shared/ui/Page";
import { Settings } from "./Settings";

export function GeneralPage() {
  return (
    <Page title="Settings" description="General settings for this server.">
      <Settings sections={["general", "clock"]} />
    </Page>
  );
}
