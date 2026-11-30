import { ChevronRight, DoorClosed, Headphones, Mic, Radio, ShieldCheck, Ticket, TrendingUp, UsersRound, Wand2, BotOff, type LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { Load } from "@/shared/ui/Load";
import { Switch } from "@/shared/ui/Switch";
import { MODULES, useModules } from "../hooks/useModules";

const LOOKS: Record<string, [LucideIcon, string]> = {
  "Auto moderation": [Wand2, "bg-accent/15 text-accent-text"],
  "Anti-nuke": [ShieldCheck, "bg-ok/15 text-ok"],
  "Block unknown bots": [BotOff, "bg-ok/15 text-ok"],
  "Anti-raid": [DoorClosed, "bg-warn/15 text-warn"],
  "Voice rooms": [Mic, "bg-sky-500/15 text-sky-300"],
  Levels: [TrendingUp, "bg-fuchsia-500/15 text-fuchsia-300"],
  Tickets: [Ticket, "bg-ok/15 text-ok"],
  Teams: [UsersRound, "bg-orange-500/15 text-orange-300"],
  Music: [Headphones, "bg-pink-500/15 text-pink-300"],
  Recording: [Radio, "bg-danger/15 text-danger"],
};

export function ModuleGrid({ base }: { base: string }) {
  const modules = useModules();

  return (
    <section className="rounded-xl border border-line bg-surface">
      <h2 className="border-b border-line px-5 py-3.5 text-[15px] font-semibold">Features</h2>
      <div className="px-2 py-2">
        <Load query={modules.config}>
          {({ config }) => (
            <ul className="grid gap-x-2 2xl:grid-cols-2">
              {MODULES.filter((module) => config[module.section]).map((module) => {
                const on = modules.isOn(config, module);
                const [Icon, tone] = LOOKS[module.title];
                return (
                  <li key={module.title} className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-hover/60">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${on ? tone : "bg-raised text-muted"}`}><Icon aria-hidden size={18} /></span>
                    <Link to={`${base}/${module.path}`} className="group min-w-0 flex-1">
                      <span className="flex items-center gap-1 font-semibold">{module.title}<ChevronRight aria-hidden size={14} className="text-muted transition-transform group-hover:translate-x-0.5" /></span>
                      <span className="block truncate text-[13px] text-muted">{module.hint}</span>
                    </Link>
                    <Switch label={module.title} checked={on} disabled={modules.pending} onChange={(value) => modules.set(config, module, value)} />
                  </li>
                );
              })}
            </ul>
          )}
        </Load>
      </div>
    </section>
  );
}
