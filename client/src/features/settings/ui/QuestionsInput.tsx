import { Plus } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import type { Question } from "../api/config.types";
import { QuestionCard } from "./QuestionCard";

interface Props {
  roles: RoleOption[];
  value: Question[];
  onChange: (value: Question[]) => void;
}

export function QuestionsInput({ roles, value, onChange }: Props) {
  const available = roles.filter((role) => role.assignable);

  return (
    <div className="flex flex-col gap-3">
      {value.map((question, index) => (
        <QuestionCard
          key={index}
          roles={available}
          value={question}
          onChange={(next) => onChange(value.map((item, position) => (position === index ? next : item)))}
          onRemove={() => onChange(value.filter((_, position) => position !== index))}
        />
      ))}
      {!available.length && <p className="text-[13px] text-muted">Create a role below the bot's own role first.</p>}
      <Button
        className="self-start"
        disabled={!available.length || value.length >= 4}
        onClick={() => onChange([...value, { question: "What are you interested in?", multiple: true, options: [{ label: available[0].name, roleId: available[0].id }] }])}
      >
        <Plus size={15} /> Add question
      </Button>
    </div>
  );
}
