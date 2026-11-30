import { Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import type { Embed } from "../api/studio.types";
import { FieldsEditor } from "./FieldsEditor";

interface Props {
  index: number;
  value: Embed;
  onChange: (value: Embed) => void;
  onRemove: () => void;
}

const LINKS = [["url", "Title link"], ["image", "Large image link"], ["thumbnail", "Small image link"]] as const;

export function EmbedEditor({ index, value, onChange, onRemove }: Props) {
  const set = (change: Partial<Embed>) => onChange({ ...value, ...change });

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-l-4 border-line bg-raised p-3" style={{ borderLeftColor: value.color }}>
      <legend className="sr-only">Card {index + 1}</legend>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Card {index + 1}</span>
        <span className="flex items-center gap-2">
          <input type="color" aria-label="Card colour" value={value.color} onChange={(event) => set({ color: event.target.value })} />
          <Button small tone="ghost" aria-label="Remove card" onClick={onRemove}><Trash2 size={14} /></Button>
        </span>
      </div>
      <Field label="Author line"><input maxLength={256} value={value.author} onChange={(event) => set({ author: event.target.value })} /></Field>
      <Field label="Title"><input maxLength={256} value={value.title} onChange={(event) => set({ title: event.target.value })} /></Field>
      <Field label="Text"><textarea rows={4} maxLength={4096} value={value.description} onChange={(event) => set({ description: event.target.value })} /></Field>
      <FieldsEditor value={value.fields} onChange={(fields) => set({ fields })} />
      {LINKS.map(([key, label]) => (
        <Field key={key} label={label}><input type="url" placeholder="https://" value={value[key]} onChange={(event) => set({ [key]: event.target.value })} /></Field>
      ))}
      <Field label="Footer"><input maxLength={2048} value={value.footer} onChange={(event) => set({ footer: event.target.value })} /></Field>
    </fieldset>
  );
}
