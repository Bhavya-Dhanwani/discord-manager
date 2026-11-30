import { Check } from "lucide-react";

const SWATCHES = ["#000000", "#5b66f4", "#3498db", "#1abc9c", "#3ecf8e", "#f1c40f", "#e67e22", "#f0655d", "#e91e63", "#9b59b6"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium">Colour</legend>
      <div className="flex flex-wrap items-center gap-2">
        {SWATCHES.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color === "#000000" ? "No colour" : color}
            aria-pressed={value === color}
            onClick={() => onChange(color)}
            className="grid size-8 place-items-center rounded-lg ring-1 ring-inset ring-white/10"
            style={{ backgroundColor: color === "#000000" ? "#8e95a5" : color }}
          >
            {value === color && <Check size={16} className="text-white" />}
          </button>
        ))}
        <input type="color" aria-label="Custom colour" value={value} onChange={(event) => onChange(event.target.value)} />
      </div>
    </fieldset>
  );
}
