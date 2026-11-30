import { Plus } from "lucide-react";
import type { Overview } from "@/shared/api/server.api";
import { Button } from "@/shared/ui/Button";
import type { CustomCommand } from "../api/config.types";
import { NEW_COMMAND } from "../state/newCommand";
import { CommandCard } from "./CommandCard";

interface Props {
  overview: Overview;
  value: CustomCommand[];
  onChange: (value: CustomCommand[]) => void;
}

export function CommandsInput({ overview, value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {value.map((command, index) => (
        <CommandCard
          key={index}
          overview={overview}
          value={command}
          onChange={(next) => onChange(value.map((item, position) => (position === index ? next : item)))}
          onRemove={() => onChange(value.filter((_, position) => position !== index))}
        />
      ))}
      <Button tone="primary" className="self-start" disabled={value.length >= 25} onClick={() => onChange([...value, { ...NEW_COMMAND, name: `command-${value.length + 1}` }])}>
        <Plus size={15} /> New command
      </Button>
    </div>
  );
}
