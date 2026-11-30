import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { Field } from "@/shared/ui/Field";
import type { useAccess } from "../hooks/useAccess";
import { AreaPicker } from "./AreaPicker";
import { ServerPicker } from "./ServerPicker";

export function InviteForm({ access, areas }: { access: ReturnType<typeof useAccess>; areas: Record<string, string> }) {
  const { rights, setRights, editing } = access;

  return (
    <Card title={editing ? `Change access for ${editing.email}` : "Invite someone"}>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); access.submit(); }}>
        {!editing && (
          <Field label="Their email">
            <input type="email" required maxLength={200} value={access.email} onChange={(event) => access.setEmail(event.target.value)} />
          </Field>
        )}
        <Check label="Full access" hint="Everything in your servers. Starting, removing and sharing the bot stay with you." checked={rights.full} onChange={(full) => setRights({ ...rights, full })} />
        {!rights.full && (
          <>
            <AreaPicker areas={areas} value={rights.areas} onChange={(next) => setRights({ ...rights, areas: next })} />
            <ServerPicker servers={access.servers} value={rights.guildIds} onChange={(guildIds) => setRights({ ...rights, guildIds })} />
          </>
        )}
        <div className="flex gap-2">
          <Button type="submit" tone="primary" disabled={!access.ready || access.pending}>{editing ? "Save access" : "Create invite"}</Button>
          {editing && <Button tone="ghost" onClick={access.cancel}>Cancel</Button>}
        </div>
      </form>
    </Card>
  );
}
