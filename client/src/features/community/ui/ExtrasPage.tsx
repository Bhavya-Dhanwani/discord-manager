import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { PostButtonCard } from "@/shared/ui/PostButtonCard";

export function ExtrasPage() {
  return (
    <Page title="Commands and verification" description="Your own replies, short text commands and a verify button.">
      <Settings sections={["community"]} />
      <PostButtonCard title="Post the verify button" hint="Save a verification role first. Members press the button to get it." url="/verify/panel" />
    </Page>
  );
}
