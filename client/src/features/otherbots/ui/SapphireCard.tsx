import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import type { useAddBot } from "../hooks/useAddBot";
import type { usePartners } from "../hooks/usePartners";
import { LOG_KINDS, SAPPHIRE } from "../state/catalog";
import { BotRow } from "./BotRow";

interface Props {
  present: boolean;
  add: ReturnType<typeof useAddBot>;
  partners: ReturnType<typeof usePartners>;
}

export function SapphireCard({ present, add, partners }: Props) {
  return (
    <Card title="Logs with Sapphire" hint="Switch off what Sapphire already posts. It is still recorded on the Activity page.">
      {present
        ? <p className="font-medium">Sapphire is in this server. <a className="text-accent" href="https://sapph.xyz" target="_blank" rel="noreferrer">Open its dashboard</a></p>
        : <ul><BotRow bot={SAPPHIRE} add={add} /></ul>}
      <div className="divide-y divide-line">
        {LOG_KINDS.map(([kind, label]) => (
          <Check key={kind} label={`Post in the log channel: ${label}`} checked={partners.posted(kind)} disabled={partners.pending} onChange={(on) => partners.setPosted(kind, on)} />
        ))}
      </div>
    </Card>
  );
}
