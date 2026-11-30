import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { useTeams } from "../hooks/useCommunity";

export function TeamList() {
  const teams = useTeams();

  return (
    <Card title="All teams">
      <Load query={teams.query}>
        {({ teams: list }) => list.length === 0 ? <Empty text="No teams yet." /> : (
          <ul className="divide-y divide-line">
            {list.map((team) => (
              <li key={team._id} className="flex flex-wrap items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{team.name} <span className="font-normal text-muted">{team.memberIds.length} member(s){team.recruiting && " · recruiting"}</span></p>
                  {team.description && <p className="break-words text-sm text-muted">{team.description}</p>}
                </div>
                <Button tone="danger" disabled={teams.pending} onClick={() => teams.remove(team)}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
      </Load>
    </Card>
  );
}
