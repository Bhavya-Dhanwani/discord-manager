import { useConfig } from "@/features/settings/hooks/useConfig";
import { useServer } from "@/shared/hooks/useServer";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { SetupForm } from "./SetupForm";

export function SetupPage() {
  const { guildId } = useServer();
  const config = useConfig();

  return (
    <Page title="Set up server" description="Build the channels and roles you choose, with the right permissions. Nothing is deleted.">
      <Load query={config}>{({ config }) => <SetupForm key={guildId} saved={config.setup} />}</Load>
    </Page>
  );
}
