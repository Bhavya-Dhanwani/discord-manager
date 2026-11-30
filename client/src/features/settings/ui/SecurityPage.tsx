import { Page } from "@/shared/ui/Page";
import { Settings } from "./Settings";

export function SecurityPage() {
  return (
    <Page title="Protection" description="Guard against server nukes, unwanted bots and raids.">
      <Settings sections={["security"]} />
    </Page>
  );
}
