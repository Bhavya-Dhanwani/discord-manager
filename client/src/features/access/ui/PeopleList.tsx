import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import type { Person } from "../api/access.api";
import type { useAccess } from "../hooks/useAccess";
import { PersonRow } from "./PersonRow";

interface Props {
  access: ReturnType<typeof useAccess>;
  areas: Record<string, string>;
  people: Person[];
}

export function PeopleList({ access, areas, people }: Props) {
  return (
    <Card title="People with access">
      {people.length === 0 ? <Empty text="Only you can use this dashboard." /> : (
        <ul className="divide-y divide-line">
          {people.map((person) => <PersonRow key={person.id} person={person} areas={areas} access={access} />)}
        </ul>
      )}
    </Card>
  );
}
