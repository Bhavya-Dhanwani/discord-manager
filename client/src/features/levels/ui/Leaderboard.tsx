import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Rank } from "@/shared/ui/Rank";
import { Tabs } from "@/shared/ui/Tabs";
import { formatMinutes } from "@/shared/utils/format";
import { BOARDS, useLeaderboard, type Ranked } from "../hooks/useLevels";

const SCORE = {
  XP: (member: Ranked) => `${member.xp.toLocaleString()} XP`,
  Messages: (member: Ranked) => `${member.messages.toLocaleString()} messages`,
  "Voice time": (member: Ranked) => formatMinutes(member.voiceMinutes),
};

export function Leaderboard() {
  const board = useLeaderboard();

  return (
    <>
      <Tabs tabs={BOARDS} active={board.by} onChange={board.setBy} />
      <Card title={`Top 100 by ${board.by === "XP" ? "XP" : board.by.toLowerCase()}`} action={<Button tone="danger" disabled={board.pending} onClick={board.reset}>Reset all</Button>}>
        <Load query={board.query}>
          {({ members }) => members.length === 0 ? <Empty text="Nothing has been counted yet. Activity counts while levels are on." /> : (
            <ol className="divide-y divide-line">
              {members.map((member, index) => (
                <li key={member.userId} className="flex items-center gap-3 py-2.5">
                  <Rank index={index} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{member.name}</p>
                    <p className="text-xs text-muted">Level {member.level} · {member.messages} messages · {formatMinutes(member.voiceMinutes)} in voice</p>
                  </div>
                  <p className="shrink-0 rounded-full bg-fuchsia-500/15 px-3 py-1 text-[13px] font-semibold text-fuchsia-300">{SCORE[board.by](member)}</p>
                </li>
              ))}
            </ol>
          )}
        </Load>
      </Card>
    </>
  );
}
