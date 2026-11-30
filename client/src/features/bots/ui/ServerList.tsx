import { Link } from "react-router";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { useServers } from "../hooks/useBots";

export function ServerList({ botId }: { botId: string }) {
  const servers = useServers(botId, true);

  return (
    <Load query={servers}>
      {({ guilds }) => guilds.length === 0 ? <Empty text="This bot is not in a server yet. Invite it to one." /> : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {guilds.map((guild) => (
            <li key={guild.id}>
              <Link to={`/bots/${botId}/${guild.id}`} className="flex items-center gap-3 rounded-md border border-line bg-raised p-3 hover:border-accent">
                {guild.iconUrl
                  ? <img src={guild.iconUrl} alt="" className="size-10 rounded-md" />
                  : <span className="grid size-10 place-items-center rounded-md border border-line font-semibold">{guild.name[0]}</span>}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{guild.name}</span>
                  <span className="block text-sm text-muted">{guild.memberCount} members</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Load>
  );
}
