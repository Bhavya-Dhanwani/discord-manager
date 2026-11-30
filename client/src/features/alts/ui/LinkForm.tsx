import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import type { useAlts } from "../hooks/useAlts";
import { AccountChoice } from "./AccountChoice";

export function LinkForm({ alts }: { alts: ReturnType<typeof useAlts> }) {
  const { pair, setPair } = alts;
  return (
    <Card title="Link two accounts yourself" hint="Search for each person by name. For someone who left or was banned, paste their user ID.">
      <form className="grid items-start gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); alts.decide(pair.first, pair.second, "linked"); }}>
        <AccountChoice label="First account" value={pair.first} onChange={(first) => setPair({ ...pair, first })} />
        <AccountChoice label="Second account" value={pair.second} onChange={(second) => setPair({ ...pair, second })} />
        <Button type="submit" tone="primary" disabled={alts.pending || !pair.first || !pair.second || pair.first === pair.second}>Link</Button>
      </form>
    </Card>
  );
}
