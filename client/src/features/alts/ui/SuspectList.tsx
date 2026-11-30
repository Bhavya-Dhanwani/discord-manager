import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import type { Suspect, useAlts } from "../hooks/useAlts";
import { AccountChip } from "./AccountChip";

export function SuspectList({ suspects, alts }: { suspects: Suspect[]; alts: ReturnType<typeof useAlts> }) {
  return (
    <Card title={`Worth checking (${suspects.length})`} hint="Discord never shows bots an address or device, so treat these as leads, not proof.">
      {suspects.length === 0 ? <Empty text="No accounts look alike right now." /> : (
        <ul className="flex flex-col gap-3">
          {suspects.map(({ score, reasons, accounts: [a, b] }) => (
            <li key={`${a.id}:${b.id}`} className={`flex flex-col gap-3 rounded-xl border border-l-4 border-line p-3 ${score >= 70 ? "border-l-danger" : "border-l-warn"}`}>
              <div className="grid gap-2 sm:grid-cols-2"><AccountChip account={a} /><AccountChip account={b} /></div>
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <span className={`rounded-full px-2.5 py-0.5 font-semibold ${score >= 70 ? "bg-danger/15 text-danger" : "bg-warn/15 text-warn"}`}>{score}% match</span>
                {reasons.map((reason) => <span key={reason} className="rounded-full bg-raised px-2.5 py-0.5 text-muted">{reason}</span>)}
              </div>
              <div className="flex gap-2">
                <Button small tone="danger" disabled={alts.pending} onClick={() => alts.decide(a.id, b.id, "linked")}>Same person</Button>
                <Button small disabled={alts.pending} onClick={() => alts.decide(a.id, b.id, "cleared")}>Not an alt</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
