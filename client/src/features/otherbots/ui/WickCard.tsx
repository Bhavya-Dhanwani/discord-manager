import { Check, ExternalLink, X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import type { useAddBot } from "../hooks/useAddBot";
import { useWick } from "../hooks/useWick";
import { WICK, WICK_STEPS } from "../state/catalog";
import { BotRow } from "./BotRow";

/** Adding Wick, checking everything around it, and what is left to do on Wick's side. */
export function WickCard({ add }: { add: ReturnType<typeof useAddBot> }) {
  const wick = useWick();
  const status = wick.query.data;

  return (
    <Card
      title="Wick"
      hint="Verification and protection. While Wick is in the server, this bot's own verification button is switched off."
      action={<a className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent" href="https://dashboard.wickbot.com" target="_blank" rel="noreferrer">Wick's dashboard <ExternalLink size={13} /></a>}
    >
      {!status?.present && (
        <>
          <p className="text-[13px] text-muted">Discord lets only a person add a bot. Press Allow, then Add to server, and approve it on Discord's screen.</p>
          <ul><BotRow bot={WICK} add={add} /></ul>
        </>
      )}
      {wick.query.error && <p role="alert" className="text-[13px] text-danger">{wick.query.error.message}</p>}
      {status?.present && (
        <ul className="divide-y divide-line">
          {status.checks.map((check) => (
            <li key={check.key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span className="flex min-w-0 flex-1 items-start gap-2.5">
                {check.ok ? <Check aria-label="Done" size={17} className="mt-0.5 shrink-0 text-ok" /> : <X aria-label="Needs doing" size={17} className="mt-0.5 shrink-0 text-danger" />}
                <span><span className="font-medium">{check.label}</span>{!check.ok && <span className="block text-[13px] text-muted">{check.help}</span>}</span>
              </span>
              {!check.ok && check.fix && <Button small tone="primary" disabled={wick.pending} onClick={() => wick.fix(check.fix!)}>Fix</Button>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 border-t border-line pt-3">
        <p className="mb-2 font-medium">On Wick's side</p>
        <p className="mb-2 text-[13px] text-muted">Wick has no way for another bot to change its settings. Do these in Discord or on its dashboard; only Wick's extra owners and trusted admins can.</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
          {WICK_STEPS.map(([step, command]) => <li key={step}>{step}{command && <code className="ml-2 select-all rounded bg-raised px-1.5 py-0.5 text-[13px]">{command}</code>}</li>)}
        </ol>
      </div>
    </Card>
  );
}
