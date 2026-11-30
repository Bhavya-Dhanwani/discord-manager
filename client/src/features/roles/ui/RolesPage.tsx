import { Plus, UserPlus } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { Empty } from "@/shared/ui/Empty";
import { NEW_ROLE, useRoles } from "../hooks/useRoles";
import { RoleEditor } from "./RoleEditor";
import { RoleList } from "./RoleList";

export function RolesPage() {
  const roles = useRoles();
  const open = roles.selectedId === "new" ? NEW_ROLE : roles.selected;

  return (
    <Page
      wide
      title="Roles"
      description="Pick a role to change what it can do and who has it."
      action={
        <div className="flex flex-wrap gap-2">
          <Button disabled={roles.moving} title="A role with all the everyday permissions and no staff powers" onClick={roles.createMember}><UserPlus size={16} /> Create member role</Button>
          <Button tone="primary" onClick={() => roles.setSelectedId("new")}><Plus size={16} /> New role</Button>
        </div>
      }
    >
      <Load query={roles.query}>
        {() => (
          <div className="grid items-start gap-4 md:grid-cols-[15rem_1fr] xl:grid-cols-[18rem_1fr]">
            <RoleList roles={roles} />
            <div className={open ? "order-first min-w-0 md:order-none" : "min-w-0"}>
              {roles.selectedId && open
                ? <RoleEditor key={roles.selectedId} id={roles.selectedId} role={open} onClose={() => roles.setSelectedId(null)} />
                : <div className="hidden rounded-xl border border-dashed border-line md:block"><Empty text="Choose a role on the left, or create a new one." /></div>}
            </div>
          </div>
        )}
      </Load>
    </Page>
  );
}
