import { Page } from "@/shared/ui/Page";
import { Settings } from "./Settings";

export function AutomodPage() {
  return (
    <Page title="Auto moderation" description="Set the rules and the bot enforces them.">
      <Settings sections={["automod", "warnRules"]} />
    </Page>
  );
}
