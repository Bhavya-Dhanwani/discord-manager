import { useConfig } from "@/features/settings/hooks/useConfig";
import { useServer } from "@/shared/hooks/useServer";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { EveryoneCard } from "./EveryoneCard";
import { PermissionForm } from "./PermissionForm";

export function PermissionsPage() {
  const { overview, guildId } = useServer();
  const config = useConfig();

  return (
    <Page wide title="Bot permissions" description="Choose who can use each part of the bot.">
      <Load query={overview}>
        {(info) => (
          <Load query={config}>
            {({ config }) => (
              // remounting after a save so the form starts from the stored list
              <div className="space-y-4">
                <EveryoneCard labels={info.botPermissions} />
                <PermissionForm key={`${guildId}:${JSON.stringify(config.permissions)}`} saved={config.permissions} overview={info} />
              </div>
            )}
          </Load>
        )}
      </Load>
    </Page>
  );
}
