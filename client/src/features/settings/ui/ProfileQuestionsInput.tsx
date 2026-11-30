import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { ProfileQuestion } from "../api/config.types";

export function ProfileQuestionsInput({ value, onChange }: { value: ProfileQuestion[]; onChange: (value: ProfileQuestion[]) => void }) {
  const edit = (index: number, change: Partial<ProfileQuestion>) =>
    onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col gap-3">
      {value.map((question, index) => (
        <fieldset key={index} className="flex flex-col gap-2 rounded-xl bg-raised p-3">
          <legend className="sr-only">Question {index + 1}</legend>
          <div className="flex gap-2">
            <input aria-label="Question" placeholder="Question" required maxLength={45} value={question.label} onChange={(event) => edit(index, { label: event.target.value })} />
            <Button tone="ghost" aria-label="Remove question" disabled={value.length === 1} onClick={() => onChange(value.filter((_, position) => position !== index))}><Trash2 size={15} /></Button>
          </div>
          <input aria-label="Example answer" placeholder="Example answer (optional)" maxLength={100} value={question.hint} onChange={(event) => edit(index, { hint: event.target.value })} />
          <div className="flex flex-wrap gap-4 text-[13px]">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={question.long} onChange={(event) => edit(index, { long: event.target.checked })} /> Long answer</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={question.required} onChange={(event) => edit(index, { required: event.target.checked })} /> Must be answered</label>
          </div>
        </fieldset>
      ))}
      <Button className="self-start" disabled={value.length >= 5} onClick={() => onChange([...value, { label: "New question", hint: "", long: false, required: false }])}><Plus size={15} /> Add question</Button>
    </div>
  );
}
