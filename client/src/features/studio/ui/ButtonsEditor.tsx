import { Plus } from "lucide-react";
import type { RoleOption } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import { NEW_BUTTON, type DesignButton } from "../api/studio.types";
import { ButtonCard } from "./ButtonCard";

interface Props {
  roles: RoleOption[];
  value: DesignButton[];
  onChange: (buttons: DesignButton[]) => void;
}

export function ButtonsEditor({ roles, value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      {value.map((button, index) => (
        <ButtonCard
          key={index}
          roles={roles}
          value={button}
          onChange={(next) => onChange(value.map((item, position) => (position === index ? next : item)))}
          onRemove={() => onChange(value.filter((_, position) => position !== index))}
        />
      ))}
      <Button small className="self-start" disabled={value.length >= 20} onClick={() => onChange([...value, NEW_BUTTON])}><Plus size={14} /> Add button</Button>
    </div>
  );
}
