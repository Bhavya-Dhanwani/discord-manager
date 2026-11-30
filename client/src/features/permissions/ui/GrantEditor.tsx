import { Trash2 } from "lucide-react";
import type { Grant } from "@/features/settings/api/config.types";
import type { RoleOption } from "@/shared/api/server.api";
import { useMemberNames } from "@/shared/hooks/useMemberNames";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { Switch } from "@/shared/ui/Switch";
import { BOT_GROUPS } from "@/shared/utils/permissions";

interface Props {
  grant: Grant;
  roles: RoleOption[];
  permissions: Record<string, string>;
  onChange: (permissions: string[], on: boolean) => void;
  onRemove: () => void;
}

export function GrantEditor({ grant, roles, permissions, onChange, onRemove }: Props) {
  const nameOf = useMemberNames(grant.type === "user" ? [grant.targetId] : []);
  const name = grant.type === "user" ? nameOf(grant.targetId) : roles.find((role) => role.id === grant.targetId)?.name ?? "Deleted role";
  const groups = Object.entries(permissions).reduce<Record<string, [string, string][]>>((all, entry) => {
    const title = BOT_GROUPS[entry[0].split(".")[0]] ?? "Other";
    return { ...all, [title]: [...(all[title] ?? []), entry] };
  }, {});

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-lg font-semibold">{name}</h2>
        <Button tone="danger" small onClick={onRemove}><Trash2 size={14} /> Remove</Button>
      </div>
      {Object.entries(groups).map(([title, items]) => {
        const keys = items.map(([key]) => key);
        return (
          <Card key={title} title={title} action={<Switch label={`All ${title} permissions`} checked={keys.every((key) => grant.allow.includes(key))} onChange={(on) => onChange(keys, on)} />}>
            <div className="-my-2 divide-y divide-line">
              {items.map(([key, label]) => <Check key={key} label={label} checked={grant.allow.includes(key)} onChange={(on) => onChange([key], on)} />)}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
