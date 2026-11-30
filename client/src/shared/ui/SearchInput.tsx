import { Search } from "lucide-react";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function SearchInput({ label, value, onChange }: Props) {
  return (
    <div className="relative">
      <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-3 text-muted" />
      <input type="search" aria-label={label} placeholder={label} className="!pl-9" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
