import { useMemberNames } from "@/shared/hooks/useMemberNames";
import { Chip } from "@/shared/ui/Chip";
import { MemberPicker } from "@/shared/ui/MemberPicker";

export function AccountChoice({ label, value, onChange }: { label: string; value: string; onChange: (id: string) => void }) {
  const nameOf = useMemberNames(value ? [value] : []);

  return value
    ? <div className="flex items-center"><Chip name={nameOf(value)} onRemove={() => onChange("")} /></div>
    : <MemberPicker label={label} onPick={onChange} />;
}
