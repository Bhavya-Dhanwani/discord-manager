interface Props {
  label: string;
  choices: [value: string, label: string][];
  value: string;
  onChange: (value: string) => void;
}

/** A few options shown side by side instead of hidden in a drop-down. */
export function Choices({ label, choices, value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2 sm:grid-cols-3">
      {choices.map(([choice, text]) => (
        <button
          key={choice}
          type="button"
          role="radio"
          aria-checked={choice === value}
          onClick={() => onChange(choice)}
          className={`rounded-lg px-3 py-2.5 text-left font-medium ring-1 ring-inset transition-colors ${choice === value ? "bg-accent/15 text-accent-text ring-accent/60" : "ring-line hover:bg-hover"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
