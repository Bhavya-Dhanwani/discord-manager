import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { RuleSection } from "../api/config.types";
import { ImageInput } from "@/features/pictures/ui/ImageInput";

export function RuleSectionsInput({ value, onChange }: { value: RuleSection[]; onChange: (value: RuleSection[]) => void }) {
  const edit = (index: number, change: Partial<RuleSection>) =>
    onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)));
  const move = (index: number, step: number) => {
    const next = [...value];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      {value.map((section, index) => (
        <fieldset key={index} className="flex flex-col gap-2 rounded-xl border border-l-4 border-line bg-raised p-3" style={{ borderLeftColor: section.color }}>
          <legend className="sr-only">Section {index + 1}</legend>
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="Section heading" required maxLength={200} className="!w-auto min-w-0 flex-1" value={section.title} onChange={(event) => edit(index, { title: event.target.value })} />
            <input type="color" aria-label="Section colour" value={section.color} onChange={(event) => edit(index, { color: event.target.value })} />
            <Button tone="ghost" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} /></Button>
            <Button tone="ghost" aria-label="Move down" disabled={index === value.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></Button>
            <Button tone="ghost" aria-label="Remove section" onClick={() => onChange(value.filter((_, position) => position !== index))}><Trash2 size={15} /></Button>
          </div>
          <textarea aria-label="Rules in this section" required rows={7} maxLength={3800} value={section.text} onChange={(event) => edit(index, { text: event.target.value })} />
          <ImageInput label={`Picture for section ${index + 1}`} value={section.image} onChange={(image) => edit(index, { image })} />
        </fieldset>
      ))}
      <Button className="self-start" disabled={value.length >= 12} onClick={() => onChange([...value, { title: "New section", text: "**1. Your rule.** Explain it here.", color: "#5b66f4", image: "" }])}><Plus size={15} /> Add section</Button>
    </div>
  );
}
