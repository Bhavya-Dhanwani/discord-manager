import { UserPlus } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/shared/ui/Button";
import { askConfirm } from "@/shared/utils/dialog";
import type { Bot } from "../api/bots.api";
import { useBotActions } from "../hooks/useBots";

const LINK = "inline-flex items-center gap-2 rounded-lg bg-raised px-3.5 text-sm font-medium ring-1 ring-inset ring-line hover:bg-hover";

export function OwnerActions({ bot }: { bot: Bot }) {
  const { power, remove } = useBotActions();
  const running = bot.status === "online" || bot.status === "starting";

  return (
    <div className="flex flex-wrap gap-2">
      <Link to={`/bots/${bot.id}/access`} className={`${LINK} h-10`}><UserPlus size={15} /> Share access</Link>
      <a href={bot.inviteUrl} target="_blank" rel="noreferrer" className={`${LINK} h-10`}>Invite to server</a>
      <Button disabled={power.isPending} onClick={() => power.mutate({ id: bot.id, state: running ? "stop" : "start" })}>{running ? "Stop" : "Start"}</Button>
      <Button
        tone="danger"
        disabled={remove.isPending}
        onClick={async () => {
          const warning = bot.unexportedAnswers ? ` Warning: ${bot.unexportedAnswers} form answer sheet(s) have never been exported and will be lost.` : "";
          if (await askConfirm(`Remove ${bot.name}? All its settings, warnings, XP, tickets and form answers stored here will be deleted.${warning}`, "Remove")) remove.mutate(bot.id);
        }}
      >
        Remove
      </Button>
    </div>
  );
}
