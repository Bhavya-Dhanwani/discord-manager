import type { Level } from "../api/access.api";

interface Props {
  areas: Record<string, string>;
  value: Record<string, Level>;
  onChange: (value: Record<string, Level>) => void;
}

const CHOICES = [["", "No access"], ["view", "View only"], ["manage", "Can change"]] as const;

export function AreaPicker({ areas, value, onChange }: Props) {
  const set = (area: string, level: string) => {
    const next = { ...value };
    if (level) next[area] = level as Level;
    else delete next[area];
    onChange(next);
  };

  return (
    <div>
      <p className="font-medium">Limited access</p>
      <p className="mb-2 text-[13px] text-muted">Without full access they can never hand out roles with staff powers. "Bot permissions" lets them grant bot commands, so give it with care.</p>
      <ul className="divide-y divide-line rounded-xl bg-raised px-3">
        {Object.entries(areas).map(([area, label]) => (
          <li key={area} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-sm">{label}</span>
            <select aria-label={label} className="!w-36" value={value[area] ?? ""} onChange={(event) => set(area, event.target.value)}>
              {CHOICES.map(([level, name]) => <option key={level} value={level}>{name}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
