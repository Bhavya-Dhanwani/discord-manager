import { Mic, Ticket, TriangleAlert, Users } from "lucide-react";
import { Link } from "react-router";
import { useServer } from "@/shared/hooks/useServer";
import { ActivityList } from "@/shared/ui/ActivityList";
import { Card } from "@/shared/ui/Card";
import { Load } from "@/shared/ui/Load";
import { ModuleGrid } from "./ModuleGrid";
import { OverviewHero } from "./OverviewHero";
import { Problems } from "./Problems";
import { Stat } from "./Stat";

export function OverviewPage() {
  const { overview, botId, guildId } = useServer();
  const base = `/bots/${botId}/${guildId}`;

  return (
    <Load query={overview}>
      {(data) => (
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
          <OverviewHero name={data.name} iconUrl={data.iconUrl} base={base} />
          {data.problems.length > 0 && <Problems problems={data.problems} inviteUrl={data.inviteUrl} />}
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Members" value={data.stats.members} icon={Users} tone="bg-sky-500/15 text-sky-300" />
            <Stat label="Open tickets" value={data.stats.openTickets} icon={Ticket} tone="bg-emerald-500/15 text-emerald-300" />
            <Stat label="Warnings" value={data.stats.warnings} icon={TriangleAlert} tone="bg-amber-500/15 text-amber-300" />
            <Stat label="Voice rooms" value={data.stats.tempRooms} icon={Mic} tone="bg-fuchsia-500/15 text-fuchsia-300" />
          </dl>
          <div className="grid items-start gap-4 xl:grid-cols-[3fr_2fr]">
            <ModuleGrid base={base} />
            <Card title="Latest activity" action={<Link to={`${base}/activity`} className="text-[13px] font-medium text-accent-text hover:underline">See all</Link>}>
              <ActivityList logs={data.activity} />
            </Card>
          </div>
        </div>
      )}
    </Load>
  );
}
