import type { Section, TicketType } from "@/features/settings/api/config.types";
import { useSection } from "@/features/settings/hooks/useConfig";
import { Card } from "@/shared/ui/Card";
import { Field } from "@/shared/ui/Field";
import { SaveBar } from "@/shared/ui/SaveBar";
import { PanelPreview } from "./PanelPreview";
import { PostPanel } from "./PostPanel";
import { TypesEditor } from "./TypesEditor";
import { ImageInput } from "@/features/pictures/ui/ImageInput";

export function PanelForm({ saved }: { saved: Section }) {
  const section = useSection("tickets", saved);
  const { draft, setDraft } = section;
  const set = (key: string, value: string | TicketType[]) => setDraft({ ...draft, [key]: value });
  const types = draft.types as TicketType[];

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); section.save(); }}>
        <Card title="Message">
          <div className="flex flex-col gap-4">
            <Field label="Title"><input required maxLength={100} value={draft.panelTitle as string} onChange={(event) => set("panelTitle", event.target.value)} /></Field>
            <Field label="Description"><textarea required rows={3} maxLength={1500} value={draft.panelDescription as string} onChange={(event) => set("panelDescription", event.target.value)} /></Field>
            <div><p className="mb-1.5 text-sm font-medium">Banner picture</p><ImageInput label="Banner picture" value={draft.bannerUrl as string} onChange={(value) => set("bannerUrl", value)} /></div>
          </div>
        </Card>
        <Card title="Buttons" hint="One per kind of ticket, up to five.">
          <TypesEditor types={types} onChange={(next) => set("types", next)} />
        </Card>
        <SaveBar changed={section.changed} pending={section.pending} onReset={section.reset} />
      </form>
      <div className="flex flex-col gap-4 xl:sticky xl:top-4">
        <Card title="Preview" hint="How members see it in Discord.">
          <PanelPreview title={draft.panelTitle as string} description={draft.panelDescription as string} bannerUrl={draft.bannerUrl as string} types={types} />
        </Card>
        <PostPanel unsaved={section.changed} />
      </div>
    </div>
  );
}
