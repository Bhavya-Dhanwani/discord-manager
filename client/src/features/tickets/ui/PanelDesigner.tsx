import { useConfig } from "@/features/settings/hooks/useConfig";
import { useServer } from "@/shared/hooks/useServer";
import { Load } from "@/shared/ui/Load";
import { PanelForm } from "./PanelForm";

export function PanelDesigner() {
  const config = useConfig();
  const { guildId } = useServer();
  return <Load query={config}>{({ config }) => <PanelForm key={guildId} saved={config.tickets} />}</Load>;
}
