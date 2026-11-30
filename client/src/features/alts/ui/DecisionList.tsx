import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import type { Decision, useAlts } from "../hooks/useAlts";
import { AccountChip } from "./AccountChip";

interface Props {
  title: string;
  empty: string;
  items: Decision[];
  alts: ReturnType<typeof useAlts>;
}

export function DecisionList({ title, empty, items, alts }: Props) {
  return (
    <Card title={`${title} (${items.length})`}>
      {items.length === 0 ? <Empty text={empty} /> : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
              {item.accounts.map((account) => <AccountChip key={account.id} account={account} />)}
              <Button small tone="ghost" disabled={alts.pending} onClick={() => alts.forget(item.id)}>Undo</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
