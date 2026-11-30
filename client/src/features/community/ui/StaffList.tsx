import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { useStaff } from "../hooks/useCommunity";

export function StaffList() {
  const staff = useStaff();

  return (
    <Card title="Staff team" hint="Sorted by points.">
      <Load query={staff}>
        {({ staff: list }) => list.length === 0 ? <Empty text="No staff yet. Add a department below, then use /staff add." /> : (
          <ul className="divide-y divide-line">
            {list.map((member) => (
              <li key={member._id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium">{member.name} <span className="font-normal text-muted">{member.department}, rank {member.rank + 1}</span></span>
                <span className="text-muted">{member.points} points · {member.strikes.length} strike(s)</span>
              </li>
            ))}
          </ul>
        )}
      </Load>
    </Card>
  );
}
