import { Plus } from "lucide-react";
import type { Form } from "@/features/settings/api/config.types";
import type { Overview } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { newForm } from "../state/newForm";
import { FormCard } from "./FormCard";

interface Props {
  overview: Overview;
  value: Form[];
  onChange: (value: Form[]) => void;
}

export function FormsInput({ overview, value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {value.map((form) => (
        <FormCard
          key={form.id}
          overview={overview}
          value={form}
          onChange={(next) => onChange(value.map((item) => (item.id === form.id ? next : item)))}
          onRemove={() => onChange(value.filter((item) => item.id !== form.id))}
        />
      ))}
      <Button tone="primary" className="self-start" disabled={value.length >= 20} onClick={() => onChange([...value, newForm(value.length)])}>
        <Plus size={15} /> New form
      </Button>
    </div>
  );
}
