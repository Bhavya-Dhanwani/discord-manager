import { Minus, Plus } from "lucide-react";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/** A number with plus and minus buttons. */
export function Stepper({ label, value, min, max, onChange }: Props) {
  const button = "grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-raised ring-1 ring-inset ring-line hover:bg-hover disabled:opacity-40";
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={`Lower ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={button}><Minus size={15} /></button>
      <input type="number" aria-label={label} required min={min} max={max} className="text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" value={value} onChange={(event) => onChange(Number(event.target.value))} />
      <button type="button" aria-label={`Raise ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={button}><Plus size={15} /></button>
    </div>
  );
}
