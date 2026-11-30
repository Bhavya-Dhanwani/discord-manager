import { Card } from "@/shared/ui/Card";
import type { Bot } from "../api/bots.api";
import { OwnDatabase } from "./OwnDatabase";
import { OwnerActions } from "./OwnerActions";
import { ServerList } from "./ServerList";

const STATUS = { online: "text-ok", starting: "text-warn", offline: "text-muted", error: "text-danger" };

export function BotCard({ bot }: { bot: Bot }) {
  return (
    <Card
      title={bot.name}
      action={bot.owner ? <OwnerActions bot={bot} /> : <span className="rounded-full bg-violet-500/15 px-3 py-1 text-[13px] font-semibold text-violet-300">Shared with you</span>}
    >
      <p className={`mb-3 text-sm capitalize ${STATUS[bot.status]}`}>● {bot.status}</p>
      {bot.error && <p role="alert" className="mb-3 text-sm text-danger">{bot.error}</p>}
      {bot.status === "online" && <ServerList botId={bot.id} />}
      {bot.owner && (
        <>
          <OwnDatabase bot={bot} kind="log" />
          <OwnDatabase bot={bot} kind="forms" />
        </>
      )}
    </Card>
  );
}
