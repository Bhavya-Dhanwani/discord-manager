import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Form } from "@/features/settings/api/config.types";
import type { Overview } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import { useRemoveForm } from "../hooks/useRemoveForm";
import { newQuestion } from "../state/newForm";
import { FormDesign } from "./FormDesign";
import { FormRules } from "./FormRules";
import { QuestionRow } from "./QuestionRow";

interface Props {
  overview: Overview;
  value: Form;
  onChange: (value: Form) => void;
  onRemove: () => void;
}

export function FormCard({ overview, value, onChange, onRemove }: Props) {
  const set = (change: Partial<Form>) => onChange({ ...value, ...change });
  const remove = useRemoveForm(value.id, onRemove);
  const [startOpen] = useState(() => !value.channelId);
  const move = (index: number, step: number) => {
    const questions = [...value.questions];
    [questions[index], questions[index + step]] = [questions[index + step], questions[index]];
    set({ questions });
  };

  return (
    <details open={startOpen} className="rounded-xl border border-l-4 border-line bg-raised" style={{ borderLeftColor: value.color }}>
      <summary className="flex items-center justify-between gap-3 px-4 py-3">
        <span className="min-w-0 truncate font-semibold">{value.name || "…"} <span className="font-normal text-muted">{value.questions.length} question(s)</span></span>
        <Button small tone="ghost" aria-label={`Remove ${value.name}`} onClick={(event) => { event.preventDefault(); remove(); }}><Trash2 size={14} /></Button>
      </summary>
      <div className="flex flex-col gap-4 border-t border-line p-4">
        <Field label="Form name (shown on the pop-up)"><input required maxLength={45} value={value.name} onChange={(event) => set({ name: event.target.value })} /></Field>
        <h3 className="font-semibold">Questions</h3>
        <p className="-mt-3 text-[13px] text-muted">Discord shows five per page. Longer forms continue on a next page.</p>
        <ol className="flex flex-col gap-2">
          {value.questions.map((question, index) => (
            <QuestionRow
              key={question.id}
              number={index + 1}
              last={index === value.questions.length - 1}
              value={question}
              onChange={(next) => set({ questions: value.questions.map((item) => (item.id === question.id ? next : item)) })}
              onMove={(step) => move(index, step)}
              onRemove={() => set({ questions: value.questions.filter((item) => item.id !== question.id) })}
            />
          ))}
        </ol>
        <Button small className="self-start" disabled={value.questions.length >= 20} onClick={() => set({ questions: [...value.questions, newQuestion()] })}><Plus size={14} /> Add a question</Button>
        <h3 className="font-semibold">Look</h3>
        <FormDesign value={value} set={set} />
        <h3 className="font-semibold">Channel and answers</h3>
        <FormRules overview={overview} value={value} set={set} />
      </div>
    </details>
  );
}
