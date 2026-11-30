import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useLines } from "@/features/settings/hooks/useLines";
import type { FormQuestion } from "@/features/settings/api/config.types";
import { Button } from "@/shared/ui/Button";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { QUESTION_KINDS, WITH_OPTIONS } from "../state/newForm";
import { AnswerCheck } from "./AnswerCheck";

interface Props {
  number: number;
  last: boolean;
  value: FormQuestion;
  onChange: (value: FormQuestion) => void;
  onMove: (step: number) => void;
  onRemove: () => void;
}

export function QuestionRow({ number, last, value, onChange, onMove, onRemove }: Props) {
  const set = (change: Partial<FormQuestion>) => onChange({ ...value, ...change });
  const options = useLines(value.options, (next) => set({ options: next }));

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{number}.</span>
        <select aria-label={`Kind of question ${number}`} className="!w-auto" value={value.type} onChange={(event) => set({ type: event.target.value as FormQuestion["type"] })}>
          {QUESTION_KINDS.map(([type, label]) => <option key={type} value={type}>{label}</option>)}
        </select>
        <span className="flex-1" />
        <Button small tone="ghost" aria-label="Move up" disabled={number === 1} onClick={() => onMove(-1)}><ArrowUp size={15} /></Button>
        <Button small tone="ghost" aria-label="Move down" disabled={last} onClick={() => onMove(1)}><ArrowDown size={15} /></Button>
        <Button small tone="ghost" aria-label={`Remove question ${number}`} onClick={onRemove}><Trash2 size={14} /></Button>
      </div>
      <Field label="Question"><input required maxLength={45} value={value.label} onChange={(event) => set({ label: event.target.value })} /></Field>
      <Field label="Help text (optional)"><input maxLength={100} value={value.hint} onChange={(event) => set({ hint: event.target.value })} /></Field>
      {WITH_OPTIONS.includes(value.type) && (
        <Field label={`Options, one per line (2 to ${value.type === "dropdown" ? 25 : 10})`}><textarea rows={4} required value={options.text} onChange={(event) => options.type(event.target.value)} /></Field>
      )}
      {(value.type === "short" || value.type === "long") && <AnswerCheck value={value} onChange={set} />}
      <Check label="Must be answered" checked={value.required} onChange={(required) => set({ required })} />
    </li>
  );
}
