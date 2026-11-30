import type { ReactNode } from "react";
import type { Overview } from "@/shared/api/server.api";
import { Card } from "@/shared/ui/Card";
import { SaveBar } from "@/shared/ui/SaveBar";
import { Switch } from "@/shared/ui/Switch";
import type { Section, SectionName } from "../api/config.types";
import { useSection } from "../hooks/useConfig";
import { SECTIONS } from "../state/fields";
import { SettingInput } from "./SettingInput";

interface Props {
  name: SectionName;
  saved: Section;
  overview: Overview;
  /** Shows the unsaved values the way members will see them. */
  preview?: (draft: Section, overview: Overview) => ReactNode;
}

export function SectionForm({ name, saved, overview, preview }: Props) {
  const spec = SECTIONS[name];
  const section = useSection(name, saved);
  // a section's own on/off switch sits in its heading
  const master = spec.fields[0].key === "enabled" ? spec.fields[0] : undefined;
  const off = master ? !section.draft.enabled : false;

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); section.save(); }}>
      {preview?.(section.draft, overview)}
      <Card
        title={spec.title}
        hint={spec.hint}
        action={master && <Switch label={master.label} checked={!off} onChange={(on) => section.setDraft({ ...section.draft, enabled: on })} />}
      >
        <div className={`-my-1 divide-y divide-line ${off ? "opacity-55" : ""}`}>
          {spec.fields.filter((field) => field !== master && (name !== "audio" || overview.audio || field.key === "sounds")).map((field) => (
            <SettingInput
              key={field.key}
              field={field}
              value={section.draft[field.key]}
              overview={overview}
              onChange={(value) => section.setDraft({ ...section.draft, [field.key]: value })}
            />
          ))}
        </div>
      </Card>
      <SaveBar changed={section.changed} pending={section.pending} onReset={section.reset} />
    </form>
  );
}
