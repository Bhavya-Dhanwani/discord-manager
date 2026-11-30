import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { formatDateTime } from "@/shared/utils/format";
import { useCases } from "../hooks/useCases";

export function CasesPage() {
  const cases = useCases();

  return (
    <Page title="Warnings and bans" description="Every moderation action, newest first.">
      <Card>
        <Load query={cases.query}>
          {({ cases: list }) => list.length === 0 ? <Empty text="No moderation actions yet." /> : (
            <ul className="divide-y divide-line">
              {list.map((item) => (
                <li key={item._id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">#{item.number} · <span className="capitalize">{item.type}</span> · {item.userName}</p>
                    <p className="break-words text-sm text-muted">{item.reason}</p>
                    <p className="text-xs text-muted">By {item.moderatorName} · {formatDateTime(item.createdAt)}{!item.active && " · removed"}</p>
                  </div>
                  {item.type === "warn" && item.active && (
                    <Button disabled={cases.pending} onClick={() => cases.removeWarning(item.number)}>Remove warning</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Load>
      </Card>
    </Page>
  );
}
