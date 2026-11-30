import { Check, Minus, X } from "lucide-react";

interface Props {
  label: string;
  value: boolean | null;
  disabled: boolean;
  onChange: (value: boolean | null) => void;
}

const STATES = [
  { value: false, name: "Deny", Icon: X, on: "bg-danger text-white" },
  { value: null, name: "Default", Icon: Minus, on: "bg-hover text-text" },
  { value: true, name: "Allow", Icon: Check, on: "bg-ok text-black" },
] as const;

/** Deny, default or allow, as three buttons side by side. */
export function TriState({ label, value, disabled, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 rounded-lg bg-bg p-0.5 ring-1 ring-inset ring-line">
      {STATES.map(({ value: option, name, Icon, on }) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={value === option}
          aria-label={name}
          title={name}
          disabled={disabled}
          onClick={() => onChange(option)}
          className={`grid h-7 w-9 place-items-center rounded-md transition-colors disabled:opacity-50 ${value === option ? on : "text-muted hover:bg-hover"}`}
        >
          <Icon aria-hidden size={15} strokeWidth={2.5} />
        </button>
      ))}
    </div>
  );
}
