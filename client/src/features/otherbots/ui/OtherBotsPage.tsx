import { useConfig } from "@/features/settings/hooks/useConfig";
import { useServer } from "@/shared/hooks/useServer";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { BotList } from "./BotList";

export function OtherBotsPage() {
  const config = useConfig();
  const { overview } = useServer();

  return (
    <Page title="Other bots" description="Work with Wick and Sapphire, and add music, sticky message and emoji bots next to this one.">
      <Load query={overview}>
        {(info) => <Load query={config}>{({ config }) => <BotList config={config} present={info.partners} />}</Load>}
      </Load>
    </Page>
  );
}
