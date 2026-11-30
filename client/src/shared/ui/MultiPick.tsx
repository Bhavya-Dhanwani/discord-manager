import { Plus } from "lucide-react";
import { Chip } from "./Chip";
import { Menu, type MenuItem } from "./Menu";

interface Props {
  items: MenuItem[];
  selected: string[];
  onChange: (ids: string[]) => void;
}

/** Chosen roles or channels as chips, with a searchable list to add more. */
export function MultiPick({ items, selected, onChange }: Props) {
  const flip = (id: string) => onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {selected.map((id) => {
        const item = items.find((entry) => entry.id === id);
        return <Chip key={id} name={item?.name ?? "Deleted"} color={item?.color} onRemove={() => flip(id)} />;
      })}
      <Menu label="Add" trigger={<><Plus size={14} /> Add</>} items={items} selected={selected} onPick={flip} />
    </div>
  );
}
