import { Button } from "@/shared/ui/Button";
import type { Bot, DatabaseKind } from "../api/bots.api";
import { useDatabase } from "../hooks/useDatabase";
import { DATABASES } from "../state/databases";

export function OwnDatabase({ bot, kind }: { bot: Bot; kind: DatabaseKind }) {
  const database = useDatabase(bot.id, kind);
  const spec = DATABASES[kind];
  const host = spec.host(bot);

  return (
    <details className="mt-4 border-t border-line pt-3">
      <summary className="text-sm font-medium">{spec.title}: {host || "stored here"}</summary>
      <form className="mt-3 flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); database.save(); }}>
        <p className="text-[13px] text-muted">{spec.about} Atlas addresses look like mongodb+srv://user:password@name.mongodb.net. The address is stored encrypted and never shown again.</p>
        <input type="password" autoComplete="off" required aria-label={`${spec.title} address`} placeholder="MongoDB address" value={database.url} onChange={(event) => database.setUrl(event.target.value)} />
        {database.error && <p role="alert" className="text-[13px] text-danger">{database.error}</p>}
        {database.done && <p role="status" className="text-[13px] text-ok">{database.done}</p>}
        <div className="flex gap-2">
          <Button small tone="primary" type="submit" disabled={database.pending}>{database.pending ? "Connecting…" : "Connect"}</Button>
          {host && <Button small tone="danger" disabled={database.pending} onClick={database.remove}>Stop using it</Button>}
        </div>
      </form>
    </details>
  );
}
