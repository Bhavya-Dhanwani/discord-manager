import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Load } from "@/shared/ui/Load";
import { useCreateHub } from "../hooks/useCreateHub";

export function CreateHub() {
  const hub = useCreateHub();

  return (
    <Card title="Quick setup" hint="Creates the starter channel and switches temporary rooms on.">
      <Load query={hub.overview}>
        {({ channels }) => (
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={hub.submit}>
            <input aria-label="Starter channel name" required maxLength={100} value={hub.name} onChange={(event) => hub.setName(event.target.value)} />
            <ChannelSelect channels={channels} kind="category" value={hub.categoryId} emptyLabel="No category" onChange={hub.setCategoryId} />
            <Button type="submit" tone="primary" disabled={hub.pending} className="whitespace-nowrap">Create channel</Button>
          </form>
        )}
      </Load>
    </Card>
  );
}
