import { Trash2 } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Check } from "@/shared/ui/Check";
import type { Question } from "../api/config.types";

interface Props {
  roles: RoleOption[];
  value: Question;
  onChange: (value: Question) => void;
  onRemove: () => void;
}

export function QuestionCard({ roles, value, onChange, onRemove }: Props) {
  const unused = roles.filter((role) => !value.options.some((option) => option.roleId === role.id));
  const setOptions = (options: Question["options"]) => onChange({ ...value, options });

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-raised p-3">
      <div className="flex gap-2">
        <input aria-label="Question" required maxLength={100} value={value.question} onChange={(event) => onChange({ ...value, question: event.target.value })} />
        <Button tone="ghost" aria-label="Remove question" onClick={onRemove}><Trash2 size={15} /></Button>
      </div>
      <Check label="Allow more than one answer" checked={value.multiple} onChange={(multiple) => onChange({ ...value, multiple })} />
      <ul className="flex flex-col gap-2">
        {value.options.map((option, index) => (
          <li key={option.roleId} className="flex items-center gap-2">
            <input aria-label="Answer" required maxLength={80} value={option.label} onChange={(event) => setOptions(value.options.map((item, position) => (position === index ? { ...item, label: event.target.value } : item)))} />
            <span className="w-32 shrink-0 truncate text-[13px] text-muted">gives {roles.find((role) => role.id === option.roleId)?.name ?? "a missing role"}</span>
            <Button tone="ghost" aria-label={`Remove answer ${option.label}`} disabled={value.options.length === 1} onClick={() => setOptions(value.options.filter((_, position) => position !== index))}><Trash2 size={15} /></Button>
          </li>
        ))}
      </ul>
      <select aria-label="Add an answer" value="" disabled={!unused.length || value.options.length >= 25} onChange={(event) => {
        const role = roles.find((item) => item.id === event.target.value);
        if (role) setOptions([...value.options, { label: role.name, roleId: role.id }]);
      }}>
        <option value="" disabled>Add an answer that gives a role…</option>
        {unused.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
    </div>
  );
}
