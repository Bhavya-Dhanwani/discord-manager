import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { useResetRules } from "../hooks/useResetRules";

export function ResetRules() {
  const reset = useResetRules();
  return (
    <Card title="Start again from the template" hint="Replaces your wording with the built-in rule book. Post the rules afterwards to update Discord." action={<Button tone="danger" disabled={!reset.ready} onClick={reset.run}>Reset rules</Button>}>
      <p className="text-[13px] text-muted">The messages already posted are edited the next time you post.</p>
    </Card>
  );
}
