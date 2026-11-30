import { useLines } from "../hooks/useLines";

interface Props {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
}

export function LinesInput({ label, value, onChange }: Props) {
  const lines = useLines(value, onChange);
  return <textarea aria-label={label} rows={4} placeholder="One per line" value={lines.text} onChange={(event) => lines.type(event.target.value)} />;
}
