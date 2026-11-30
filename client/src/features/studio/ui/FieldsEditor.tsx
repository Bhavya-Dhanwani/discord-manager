import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { Embed } from "../api/studio.types";

export function FieldsEditor({ value, onChange }: { value: Embed["fields"]; onChange: (fields: Embed["fields"]) => void }) {
  const edit = (index: number, change: Partial<Embed["fields"][number]>) =>
    onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col gap-2">
      {value.map((field, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <input aria-label="Field name" placeholder="Heading" required maxLength={256} className="!w-40" value={field.name} onChange={(event) => edit(index, { name: event.target.value })} />
          <input aria-label="Field text" placeholder="Text" required maxLength={1024} className="!w-auto min-w-0 flex-1" value={field.value} onChange={(event) => edit(index, { value: event.target.value })} />
          <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={field.inline} onChange={(event) => edit(index, { inline: event.target.checked })} /> Side by side</label>
          <Button small tone="ghost" aria-label="Remove field" onClick={() => onChange(value.filter((_, position) => position !== index))}><Trash2 size={14} /></Button>
        </div>
      ))}
      <Button small className="self-start" disabled={value.length >= 10} onClick={() => onChange([...value, { name: "", value: "", inline: false }])}><Plus size={14} /> Add column</Button>
    </div>
  );
}
