import { Plus, Trash2 } from "lucide-react";
import type { TicketType } from "@/features/settings/api/config.types";
import { Button } from "@/shared/ui/Button";
import { BUTTON_COLORS } from "../state/colors";

interface Props {
  types: TicketType[];
  onChange: (types: TicketType[]) => void;
}

export function TypesEditor({ types, onChange }: Props) {
  const edit = (index: number, change: Partial<TicketType>) =>
    onChange(types.map((item, position) => (position === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col gap-3">
      {types.map((type, index) => (
        <fieldset key={index} className="flex flex-col gap-2 rounded-xl bg-raised p-3">
          <legend className="sr-only">Button {index + 1}</legend>
          <div className="flex gap-2">
            <input aria-label="Emoji" placeholder="🎫" maxLength={8} className="!w-16 text-center" value={type.emoji} onChange={(event) => edit(index, { emoji: event.target.value.trim() })} />
            <input aria-label="Button name" placeholder="Button name" required maxLength={40} value={type.label} onChange={(event) => edit(index, { label: event.target.value })} />
            <Button tone="ghost" aria-label="Remove button" disabled={types.length === 1} onClick={() => onChange(types.filter((_, position) => position !== index))}><Trash2 size={15} /></Button>
          </div>
          <input aria-label="Short description" placeholder="Short description" maxLength={200} value={type.description} onChange={(event) => edit(index, { description: event.target.value })} />
          <div role="radiogroup" aria-label="Button colour" className="flex gap-2">
            {Object.entries(BUTTON_COLORS).map(([color, classes]) => (
              <button key={color} type="button" role="radio" aria-checked={type.color === color} aria-label={color} onClick={() => edit(index, { color: color as TicketType["color"] })} className={`h-7 w-12 rounded-md ${classes} ${type.color === color ? "ring-2 ring-white" : "opacity-60"}`} />
            ))}
          </div>
        </fieldset>
      ))}
      <Button className="self-start" disabled={types.length >= 5} onClick={() => onChange([...types, { label: "New type", emoji: "", description: "", color: "secondary" }])}>
        <Plus size={15} /> Add button
      </Button>
    </div>
  );
}
