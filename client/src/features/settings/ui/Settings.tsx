import type { ComponentProps } from "react";
import { useServer } from "@/shared/hooks/useServer";
import { Load } from "@/shared/ui/Load";
import type { SectionName } from "../api/config.types";
import { useConfig } from "../hooks/useConfig";
import { SectionForm } from "./SectionForm";

/** The settings forms for the given sections, once their data has loaded. */
export function Settings({ sections, preview }: { sections: SectionName[]; preview?: ComponentProps<typeof SectionForm>["preview"] }) {
  const { overview, guildId } = useServer();
  const config = useConfig();

  return (
    <Load query={overview}>
      {(info) => (
        <Load query={config}>
          {({ config }) => sections.map((name) => (
            <SectionForm key={`${guildId}:${name}`} name={name} saved={config[name]} overview={info} preview={preview} />
          ))}
        </Load>
      )}
    </Load>
  );
}
