import { Plus, Trash2 } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { Check } from "@/shared/ui/Check";
import type { DesignMenu } from "../api/studio.types";

interface Props {
  roles: RoleOption[];
  value: DesignMenu | null | undefined;
  onChange: (menu: DesignMenu | null) => void;
}

export function MenuEditor({ roles, value, onChange }: Props) {
  const available = roles.filter((role) => role.assignable);
  if (!value) {
    return (
      <Button small className="self-start" disabled={!available.length} onClick={() => onChange({ placeholder: "Pick your roles", multiple: true, options: [{ label: available[0].name, description: "", roleId: available[0].id }] })}>
        <Plus size={14} /> Add role menu
      </Button>
    );
  }
  const unused = available.filter((role) => !value.options.some((option) => option.roleId === role.id));
  const setOptions = (options: DesignMenu["options"]) => (options.length ? onChange({ ...value, options }) : onChange(null));
  const edit = (index: number, change: Partial<DesignMenu["options"][number]>) =>
    setOptions(value.options.map((item, position) => (position === index ? { ...item, ...change } : item)));

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl bg-raised p-3">
      <legend className="sr-only">Role menu</legend>
      <div className="flex gap-2">
        <input aria-label="Menu text" maxLength={100} value={value.placeholder} onChange={(event) => onChange({ ...value, placeholder: event.target.value })} />
        <Button tone="ghost" aria-label="Remove menu" onClick={() => onChange(null)}><Trash2 size={15} /></Button>
      </div>
      <Check label="Allow more than one choice" checked={value.multiple} onChange={(multiple) => onChange({ ...value, multiple })} />
      {value.options.map((option, index) => (
        <div key={option.roleId} className="flex items-center gap-2">
          <input aria-label="Choice" required maxLength={100} value={option.label} onChange={(event) => edit(index, { label: event.target.value })} />
          <input aria-label="Choice description" placeholder="Description" maxLength={100} value={option.description} onChange={(event) => edit(index, { description: event.target.value })} />
          <Button tone="ghost" aria-label={`Remove choice ${option.label}`} onClick={() => setOptions(value.options.filter((_, position) => position !== index))}><Trash2 size={15} /></Button>
        </div>
      ))}
      <select aria-label="Add a choice" value="" disabled={!unused.length || value.options.length >= 25} onChange={(event) => {
        const role = unused.find((item) => item.id === event.target.value);
        if (role) setOptions([...value.options, { label: role.name, description: "", roleId: role.id }]);
      }}>
        <option value="" disabled>Add a choice that gives a role…</option>
        {unused.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </select>
    </fieldset>
  );
}
