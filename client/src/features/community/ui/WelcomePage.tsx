import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { PostButtonCard } from "@/shared/ui/PostButtonCard";
import { WelcomePreview } from "./WelcomePreview";

export function WelcomePage() {
  return (
    <Page title="Welcome messages" description="Design what new members see, and what is said when someone leaves.">
      <Settings sections={["welcome"]} preview={(draft, overview) => <WelcomePreview draft={draft} server={overview.name} count={overview.stats.members + 1} />} />
      <PostButtonCard title="Send a test" hint="Save first. The bot greets itself, so nobody is pinged." url="/welcome/test" label="Send test" />
    </Page>
  );
}
