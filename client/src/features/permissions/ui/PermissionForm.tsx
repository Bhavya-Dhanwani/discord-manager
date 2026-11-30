import type { Grant } from "@/features/settings/api/config.types";
import type { Overview } from "@/shared/api/server.api";
import { Empty } from "@/shared/ui/Empty";
import { SaveBar } from "@/shared/ui/SaveBar";
import { usePermissions } from "../hooks/usePermissions";
import { GrantEditor } from "./GrantEditor";
import { GrantList } from "./GrantList";

export function PermissionForm({ saved, overview }: { saved: Grant[]; overview: Overview }) {
  const form = usePermissions(saved);

  return (
    <form onSubmit={(event) => { event.preventDefault(); form.save(); }}>
      <div className="grid items-start gap-4 md:grid-cols-[15rem_1fr] xl:grid-cols-[18rem_1fr]">
        <GrantList form={form} roles={overview.roles} />
        {form.selected ? (
          <GrantEditor
            key={form.selected.targetId}
            grant={form.selected}
            roles={overview.roles}
            permissions={overview.botPermissions}
            onChange={(keys, on) => form.setAllowed(form.selected!.targetId, keys, on)}
            onRemove={() => form.remove(form.selected!.targetId)}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-line">
            <Empty text="Add a role or member on the left, then switch on what they may do. Until then only the owner and administrators have staff powers." />
          </div>
        )}
      </div>
      <SaveBar changed={form.changed} pending={form.pending} onReset={form.reset} />
    </form>
  );
}
