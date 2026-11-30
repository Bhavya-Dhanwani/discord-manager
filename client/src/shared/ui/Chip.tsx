import { X } from "lucide-react";
import { RoleDot } from "./RoleDot";

interface Props {
  name: string;
  color?: string;
  onRemove?: () => void;
}

export function Chip({ name, color, onRemove }: Props) {
  return (
    <span className="inline-flex h-8 max-w-full items-center gap-2 rounded-lg bg-raised px-2.5 text-[13px] font-medium ring-1 ring-inset ring-line">
      {color !== undefined && <RoleDot color={color} />}
      <span className="truncate">{name}</span>
      {onRemove && (
        <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="-mr-1 rounded p-0.5 text-muted hover:bg-hover hover:text-danger">
          <X size={14} />
        </button>
      )}
    </span>
  );
}
