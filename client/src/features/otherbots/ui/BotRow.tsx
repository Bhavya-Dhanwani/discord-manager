import { ExternalLink } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { useAddBot } from "../hooks/useAddBot";

interface Props {
  bot: { name: string; kind: string; hint: string; id: string; page: string; permissions: string };
  add: ReturnType<typeof useAddBot>;
}

const LINK = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium ring-1 ring-inset ring-line hover:bg-hover";

export function BotRow({ bot, add }: Props) {
  const allowed = add.allowed(bot.id);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium">{bot.name} <span className="text-[12px] text-muted">· {bot.kind}</span></p>
        <p className="text-[13px] text-muted">{bot.hint}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a className={LINK} href={bot.page} target="_blank" rel="noreferrer">Check it <ExternalLink size={13} /></a>
        {allowed
          ? <a className={`${LINK} bg-accent text-white`} href={add.inviteUrl(bot.id, bot.permissions)} target="_blank" rel="noreferrer">Add to server <ExternalLink size={13} /></a>
          : <Button small tone="primary" disabled={add.pending} onClick={() => add.allow(bot.id, bot.name)}>Allow</Button>}
      </div>
    </li>
  );
}
