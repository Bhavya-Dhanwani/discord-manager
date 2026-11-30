import { useState } from "react";
import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { SearchInput } from "@/shared/ui/SearchInput";
import { PERMISSION_GROUPS } from "@/shared/utils/permissions";

interface Props {
  granted: string[];
  onChange: (permission: string, on: boolean) => void;
}

export function RolePermissions({ granted, onChange }: Props) {
  const [search, setSearch] = useState("");
  const matches = (text: string) => text.toLowerCase().includes(search.toLowerCase());

  return (
    <>
      <SearchInput label="Search permissions" value={search} onChange={setSearch} />
      {PERMISSION_GROUPS.map((group) => {
        const items = group.items.filter(([, label, hint]) => matches(label) || matches(hint));
        if (!items.length) return null;
        const on = group.items.filter(([key]) => granted.includes(key)).length;
        return (
          <Card key={group.title} title={group.title} hint={`${on} of ${group.items.length} on`}>
            <div className="-my-2 divide-y divide-line">
              {items.map(([key, label, hint]) => (
                <Check key={key} label={label} hint={hint} checked={granted.includes(key)} onChange={(value) => onChange(key, value)} />
              ))}
            </div>
          </Card>
        );
      })}
    </>
  );
}
