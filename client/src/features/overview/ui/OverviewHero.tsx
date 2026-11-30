import { Hash, Shield, Sticker, Users, Wand2 } from "lucide-react";
import { Link } from "react-router";
import { ServerIcon } from "@/shared/ui/ServerIcon";

const SHORTCUTS = [
  ["members", "Members", Users], ["roles", "Roles", Shield], ["channels", "Channels", Hash], ["assets", "Assets", Sticker],
] as const;

interface Props {
  name: string;
  iconUrl: string | null;
  base: string;
}

export function OverviewHero({ name, iconUrl, base }: Props) {
  return (
    <header className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:flex-wrap sm:items-center">
      <ServerIcon large name={name} url={iconUrl} />
      <div className="min-w-0 flex-1 basis-52">
        <h1 className="truncate text-2xl font-semibold tracking-tight">{name}</h1>
        <p className="truncate text-muted">Everything about your server in one place.</p>
      </div>
      <nav aria-label="Shortcuts" className="flex flex-wrap gap-2">
        <Link to={`${base}/setup`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 font-semibold text-white hover:brightness-110">
          <Wand2 aria-hidden size={16} /> Set up server
        </Link>
        {SHORTCUTS.map(([path, label, Icon]) => (
          <Link key={path} to={`${base}/${path}`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-raised px-3.5 font-medium ring-1 ring-inset ring-line hover:bg-hover">
            <Icon aria-hidden size={16} /> {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
