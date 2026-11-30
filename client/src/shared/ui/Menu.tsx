import { Check } from "lucide-react";
import { usePicker } from "@/shared/hooks/usePicker";
import { RoleDot } from "./RoleDot";
import type { ReactNode } from "react";

export interface MenuItem {
  id: string;
  name: string;
  color?: string;
}

interface Props {
  trigger: ReactNode;
  label: string;
  items: MenuItem[];
  selected?: string[];
  disabled?: boolean;
  onPick: (id: string) => void;
}

/** A searchable drop-down for choosing roles or channels. */
export function Menu({ trigger, label, items, selected, disabled, onPick }: Props) {
  const picker = usePicker();
  const shown = items.filter((item) => item.name.toLowerCase().includes(picker.search.toLowerCase()));

  return (
    <div ref={picker.ref} className="relative">
      <button type="button" aria-label={label} aria-expanded={picker.open} disabled={disabled} onClick={picker.toggle} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed border-line px-2.5 text-[13px] font-medium text-muted hover:border-accent hover:text-text disabled:opacity-45">
        {trigger}
      </button>
      {picker.open && (
        <div className="absolute left-0 top-10 z-30 w-60 rounded-xl border border-line bg-raised p-2">
          <input autoFocus aria-label="Search" placeholder="Search…" value={picker.search} onChange={(event) => picker.setSearch(event.target.value)} />
          <ul className="mt-2 max-h-60 overflow-y-auto">
            {shown.length === 0 && <li className="px-2 py-3 text-center text-[13px] text-muted">Nothing found</li>}
            {shown.map((item) => (
              <li key={item.id}>
                {/* lists that tick several choices stay open, single picks close */}
                <button type="button" onClick={() => { onPick(item.id); if (!selected) picker.toggle(); }}className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-hover">
                  {item.color !== undefined && <RoleDot color={item.color} />}
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  {selected?.includes(item.id) &&<Check aria-label="Selected" size={16} className="text-accent-text" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
