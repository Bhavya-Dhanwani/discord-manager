import { Button } from "@/shared/ui/Button";
import type { Person } from "../api/access.api";
import type { useAccess } from "../hooks/useAccess";

interface Props {
  person: Person;
  areas: Record<string, string>;
  access: ReturnType<typeof useAccess>;
}

export function PersonRow({ person, areas, access }: Props) {
  const summary = person.full ? "Full access"
    : Object.entries(person.areas).map(([area, level]) => `${areas[area]?.split(" ")[0] ?? area} (${level === "view" ? "view" : "change"})`).join(", ");

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{person.email}</p>
        <p className="text-[13px] text-muted">{summary}{!person.full && person.guildIds.length > 0 && ` · ${person.guildIds.length} server(s)`}</p>
        <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${person.accepted ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn"}`}>
          {person.accepted ? "Joined" : "Waiting"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {!person.accepted && <Button small disabled={access.pending} onClick={() => access.renew(person)}>New link</Button>}
        <Button small disabled={access.pending} onClick={() => access.edit(person)}>Change</Button>
        <Button small tone="danger" disabled={access.pending} onClick={() => access.remove(person)}>Remove</Button>
      </div>
    </li>
  );
}
