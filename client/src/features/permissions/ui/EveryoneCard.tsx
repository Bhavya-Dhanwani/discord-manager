import type { Overview } from "@/shared/api/server.api";
import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { useEveryone } from "../hooks/useEveryone";
import { EVERYDAY } from "../state/everyday";

export function EveryoneCard({ labels }: { labels: Overview["botPermissions"] }) {
  const everyone = useEveryone();
  if (!everyone.open) return null;

  return (
    <Card title="Everyone may" hint="Switch one off to limit it to the roles and people you add below. Changes apply at once. Help and privacy commands always stay open.">
      <div className="grid gap-x-6 sm:grid-cols-2">
        {EVERYDAY.map((key) => (
          <Check key={key} label={labels[key] ?? key} checked={everyone.open!.includes(key)} disabled={everyone.pending} onChange={(on) => everyone.set(key, on)} />
        ))}
      </div>
    </Card>
  );
}
