import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { useProfiles } from "../hooks/useProfiles";

export function ProfileList() {
  const profiles = useProfiles();

  return (
    <Card title="Saved profiles">
      <Load query={profiles.query}>
        {({ profiles: items }) => items.length === 0 ? <Empty text="Nobody has made a profile yet." /> : (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.userId} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{item.name}</p>
                  <dl className="mt-1 flex flex-col gap-1 text-[13px]">
                    {item.profile.map((answer) => <div key={answer.label}><dt className="text-muted">{answer.label}</dt><dd className="whitespace-pre-wrap break-words">{answer.value}</dd></div>)}
                  </dl>
                </div>
                <Button small tone="danger" disabled={profiles.pending} onClick={() => profiles.remove(item)}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
      </Load>
    </Card>
  );
}
