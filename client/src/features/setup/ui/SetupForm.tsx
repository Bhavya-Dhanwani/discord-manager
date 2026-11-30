import { Wand2 } from "lucide-react";
import type { Config } from "@/features/settings/api/config.types";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import { useSetup } from "../hooks/useSetup";
import { PACKS } from "../state/packs";
import { ItemRow } from "./ItemRow";
import { PackRow } from "./PackRow";

export function SetupForm({ saved }: { saved: Config["setup"] }) {
  const setup = useSetup(saved);

  return (
    <>
      <Card title="What to create" hint="Switch off anything you do not want. It stays off the next time too.">
        <div className="divide-y divide-line">
          {PACKS.map((pack) => <PackRow key={pack.key} pack={pack} setup={setup} />)}
        </div>
        {setup.picked.includes("clock") && (
          <div className="mt-3"><Field label="Time zone for the clock"><input value={setup.timezone} onChange={(event) => setup.setTimezone(event.target.value)} /></Field></div>
        )}
      </Card>
      <Card title="Roles and permissions">
        <ul className="flex flex-col gap-2">{["Owner", "Member"].map((item) => <ItemRow key={item} item={item} setup={setup} />)}</ul>
        <p className="mt-2 text-[13px] text-muted">Owner gets Administrator and full bot bypass, and is given to the server owner.</p>
        <Check label="Set permissions" hint="Only staff write in welcome, rules and announcements, staff channels stay hidden, and @everyone gets everyday permissions. This replaces what @everyone may do." checked={setup.wanted("permissions")} onChange={(on) => setup.want("permissions", on)} />
        <Button tone="primary" className="mt-4" disabled={!setup.full || !setup.picked.length || setup.pending} onClick={setup.run}>
          <Wand2 size={16} /> {setup.pending ? "Setting up…" : "Set up server"}
        </Button>
        {!setup.full && <p className="mt-2 text-[13px] text-muted">This needs full access.</p>}
      </Card>
      {setup.created && (
        <Card title={setup.created.length ? "Created" : "Everything is already there"}>
          <ul className="flex flex-wrap gap-2">{setup.created.map((name, index) => <li key={index} className="rounded-full bg-ok/15 px-3 py-1 text-[13px] font-medium text-ok">{name}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
