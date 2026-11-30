import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { PostButtonCard } from "@/shared/ui/PostButtonCard";
import { ProfileList } from "./ProfileList";

export function ProfilesPage() {
  return (
    <Page title="Member profiles" description="Ask new members about themselves and show it as a card.">
      <Settings sections={["profiles"]} />
      <PostButtonCard title="Post a profile button" hint="Save first. Anyone can use it to make or change their profile." url="/profiles/panel" />
      <ProfileList />
    </Page>
  );
}
