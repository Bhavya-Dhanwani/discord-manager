import { Button } from "@/shared/ui/Button";
import type { Pair } from "../api/config.types";

interface Props {
  value: Pair[];
  nameLabel: string;
  valueLabel: string;
  onChange: (value: Pair[]) => void;
}

/** A list of named entries, such as custom commands or sounds. */
export function PairsInput({ value, nameLabel, valueLabel, onChange }: Props) {
  const edit = (index: number, change: Partial<Pair>) =>
    onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)));

  return (
    <div className="flex flex-col gap-3">
      {value.map((pair, index) => (
        <div key={index} className="grid gap-2 sm:grid-cols-[10rem_1fr_auto]">
          <input required aria-label={nameLabel} placeholder={nameLabel} maxLength={30} pattern="[a-zA-Z0-9_\-]+" value={pair.name} onChange={(event) => edit(index, { name: event.target.value })} />
          <textarea required rows={1} aria-label={valueLabel} placeholder={valueLabel} value={pair.value} onChange={(event) => edit(index, { value: event.target.value })} />
          <Button tone="danger" onClick={() => onChange(value.filter((_, position) => position !== index))}>Remove</Button>
        </div>
      ))}
      <Button className="self-start" onClick={() => onChange([...value, { name: "", value: "" }])}>Add</Button>
    </div>
  );
}
