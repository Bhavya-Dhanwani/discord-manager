import { ArrowLeft, Check, ChevronsUpDown } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { usePicker } from "@/shared/hooks/usePicker";
import { useServer } from "@/shared/hooks/useServer";
import { useServerList } from "@/shared/hooks/useServerList";
import { ServerIcon } from "./ServerIcon";

/** The current server, with a drop-down to jump to another one of this bot. */
export function ServerSwitcher() {
  const { botId, guildId, overview } = useServer();
  const picker = usePicker();
  const navigate = useNavigate();
  const servers = useServerList(botId);
  const name = overview.data?.name ?? "Server";

  return (
    <div ref={picker.ref} className="relative border-b border-line p-2.5">
      <button type="button" aria-expanded={picker.open} onClick={picker.toggle} className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-hover">
        <ServerIcon name={name} url={overview.data?.iconUrl} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold leading-tight">{name}</span>
          <span className="block text-[12px] text-muted">{overview.data ? `${overview.data.stats.members} members` : " "}</span>
        </span>
        <ChevronsUpDown aria-hidden size={15} className="shrink-0 text-muted" />
      </button>
      {picker.open && (
        <div className="absolute inset-x-2.5 top-full z-40 rounded-xl border border-line bg-raised p-1.5">
          <ul className="max-h-60 overflow-y-auto">
            {servers.data?.guilds.map((server) => (
              <li key={server.id}>
                <button type="button" onClick={() => { picker.toggle(); navigate(`/bots/${botId}/${server.id}`); }} className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-hover">
                  <ServerIcon name={server.name} url={server.iconUrl} small />
                  <span className="min-w-0 flex-1 truncate">{server.name}</span>
                  {server.id === guildId && <Check aria-label="Current" size={15} className="text-accent-text" />}
                </button>
              </li>
            ))}
          </ul>
          <Link to="/" className="mt-1 flex items-center gap-2 border-t border-line px-2 pb-1 pt-2.5 text-[13px] text-muted hover:text-text">
            <ArrowLeft size={14} /> All bots
          </Link>
        </div>
      )}
    </div>
  );
}
