import { Settings } from "@/features/settings/ui/Settings";
import { Card } from "@/shared/ui/Card";
import { Page } from "@/shared/ui/Page";
import { CreateHub } from "./CreateHub";

const COMMANDS = "name, status, limit, lock, unlock, hide, unhide, chat, trust, untrust, invite, region, block, unblock, kick, transfer, soundboard, delete, info, panel";

export function VoicePage() {
  return (
    <Page title="Voice rooms" description="Members get their own temporary room and control it.">
      <CreateHub />
      <Settings sections={["voice"]} />
      <Card title="What room owners can do" hint="Each room has a panel of buttons in its chat. They can also type /voice while inside their room.">
        <p className="text-sm text-muted">{COMMANDS}</p>
      </Card>
    </Page>
  );
}
