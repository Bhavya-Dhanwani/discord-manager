import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";

export function AudioPage() {
  return (
    <Page title="Music and recording" description="Audio links, radio, a soundboard and consent based recording.">
      <Settings sections={["audio"]} />
    </Page>
  );
}
