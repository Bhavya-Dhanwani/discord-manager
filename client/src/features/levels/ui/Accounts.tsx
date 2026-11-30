import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { formatDate } from "@/shared/utils/format";
import { useAccounts } from "../hooks/useLevels";

export function Accounts() {
  const accounts = useAccounts();

  return (
    <Card
      title="Discord account age"
      hint="Old accounts are usually your long-time users. Very new ones are worth watching."
      action={
        <select aria-label="Order" className="!w-auto" value={accounts.order} onChange={(event) => accounts.setOrder(event.target.value as "oldest" | "newest")}>
          <option value="oldest">Oldest first</option>
          <option value="newest">Newest first</option>
        </select>
      }
    >
      <Load query={accounts.query}>
        {({ accounts: list }) => list.length === 0 ? <Empty text="No members found." /> : (
          <ul className="divide-y divide-line">
            {list.map((account) => (
              <li key={account.id} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium">{account.name} <span className="font-normal text-muted">{account.tag}</span></span>
                <span className="text-muted">Created {formatDate(account.createdAt)}{account.joinedAt && ` · joined ${formatDate(account.joinedAt)}`}</span>
              </li>
            ))}
          </ul>
        )}
      </Load>
    </Card>
  );
}
