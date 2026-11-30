import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import type { RoleDraft } from "../hooks/useRoles";
import { ColorPicker } from "./ColorPicker";

interface Props {
  draft: RoleDraft;
  onChange: (change: Partial<RoleDraft>) => void;
}

export function RoleDisplay({ draft, onChange }: Props) {
  return (
    <Card title="How it looks">
      <div className="flex flex-col gap-4">
        <Field label="Role name">
          <input required maxLength={100} value={draft.name} onChange={(event) => onChange({ name: event.target.value })} />
        </Field>
        <ColorPicker value={draft.color} onChange={(color) => onChange({ color })} />
        <div className="divide-y divide-line">
          <Check label="Show members separately" hint="List people with this role in their own group." checked={draft.hoist} onChange={(hoist) => onChange({ hoist })} />
          <Check label="Anyone can mention it" hint="Members can ping everyone with this role." checked={draft.mentionable} onChange={(mentionable) => onChange({ mentionable })} />
        </div>
      </div>
    </Card>
  );
}
