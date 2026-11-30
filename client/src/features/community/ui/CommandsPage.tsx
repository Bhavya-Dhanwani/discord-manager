import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";

export function CommandsPage() {
  return (
    <Page title="Custom commands" description="Make your own slash commands: roles, messages, moderation, voice, channels, XP and more, each with its own permission.">
      <Settings sections={["commands"]} />
    </Page>
  );
}
