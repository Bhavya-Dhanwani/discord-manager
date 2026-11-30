import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { PostButtonCard } from "@/shared/ui/PostButtonCard";

export function OnboardingPage() {
  return (
    <Page title="Onboarding" description="Greet new members, show your rules and let them pick roles.">
      <Settings sections={["onboarding"]} />
      <PostButtonCard title="For members who already joined" hint="Turn onboarding on and save, then post a Get started button." url="/onboarding/panel" />
    </Page>
  );
}
