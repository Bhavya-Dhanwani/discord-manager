import { Plus, Trash2 } from "lucide-react";
import { ImageInput } from "@/features/pictures/ui/ImageInput";
import type { Form } from "@/features/settings/api/config.types";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";

/** How the form looks in its channel: text, pictures and buttons. */
export function FormDesign({ value, set }: { value: Form; set: (change: Partial<Form>) => void }) {
  const link = (index: number, change: Partial<Form["links"][number]>) => set({ links: value.links.map((item, at) => (at === index ? { ...item, ...change } : item)) });

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
        <Field label="Heading (empty uses the name)"><input maxLength={200} value={value.title} onChange={(event) => set({ title: event.target.value })} /></Field>
        <Field label="Colour"><input type="color" value={value.color} onChange={(event) => set({ color: event.target.value })} /></Field>
      </div>
      <Field label="Description"><textarea rows={4} maxLength={1500} value={value.description} onChange={(event) => set({ description: event.target.value })} /></Field>
      <div><p className="mb-1.5 text-sm font-medium">Large picture</p><ImageInput label="Large picture" value={value.image} onChange={(image) => set({ image })} /></div>
      <div><p className="mb-1.5 text-sm font-medium">Small corner picture</p><ImageInput label="Corner picture" value={value.thumbnail} onChange={(thumbnail) => set({ thumbnail })} /></div>
      <div className="grid gap-3 sm:grid-cols-[1fr_5rem_9rem]">
        <Field label="Button text"><input required maxLength={80} value={value.buttonLabel} onChange={(event) => set({ buttonLabel: event.target.value })} /></Field>
        <Field label="Emoji"><input maxLength={8} value={value.buttonEmoji} onChange={(event) => set({ buttonEmoji: event.target.value.trim() })} /></Field>
        <Field label="Button colour">
          <select value={value.buttonStyle} onChange={(event) => set({ buttonStyle: event.target.value as Form["buttonStyle"] })}>
            <option value="primary">Blue</option><option value="secondary">Grey</option><option value="success">Green</option><option value="danger">Red</option>
          </select>
        </Field>
      </div>
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm font-medium">Link buttons</p>
        {value.links.map((item, index) => (
          <div key={index} className="flex w-full flex-wrap gap-2">
            <input aria-label="Button text" required maxLength={80} placeholder="Button text" className="!w-40" value={item.label} onChange={(event) => link(index, { label: event.target.value })} />
            <input aria-label="Button link" required type="url" pattern="https://.*" placeholder="https://…" className="!w-auto min-w-0 flex-1" value={item.url} onChange={(event) => link(index, { url: event.target.value.trim() })} />
            <Button small tone="ghost" aria-label="Remove link" onClick={() => set({ links: value.links.filter((_, at) => at !== index) })}><Trash2 size={14} /></Button>
          </div>
        ))}
        <Button small disabled={value.links.length >= 4} onClick={() => set({ links: [...value.links, { label: "", url: "" }] })}><Plus size={14} /> Add a link button</Button>
      </div>
    </>
  );
}
