import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { SaveBar } from "@/shared/ui/SaveBar";
import { useSidebar } from "../hooks/useSidebar";
import { HiddenRole } from "./HiddenRole";
import { ManagersCard } from "./ManagersCard";
import { Preview } from "./Preview";
import { ShownRole } from "./ShownRole";

export function SidebarPage() {
  const list = useSidebar();

  return (
    <Page wide title="Member list" description="Choose which roles get their own group in the list beside the chat, and in what order.">
      <Load query={list.query}>
        {() => (
          <div className="grid items-start gap-4 xl:grid-cols-[1fr_18rem]">
            <form className="flex min-w-0 flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void list.save(); }}>
              <Card title="Shown as groups, top first" hint="Drag or use the arrows. The pencil changes a role's name, colour and icon.">
                {list.shown.length === 0 ? <Empty text="No role has its own group. Add one below." /> : (
                  <ol className="divide-y divide-line">{list.shown.map((role, index) => <ShownRole key={role.id} role={role} index={index} list={list} />)}</ol>
                )}
              </Card>
              <Card title="Not shown" hint="These roles still work; their members are just not grouped by them.">
                <ul className="divide-y divide-line">{list.hidden.map((role) => <HiddenRole key={role.id} role={role} list={list} />)}</ul>
              </Card>
              <p className="text-[13px] text-muted">Locked roles are at or above the bot's own role, or need full access. Move the bot's role higher on the Roles page to change them. Discord orders groups by the role list, so reordering here moves roles there too.</p>
              <SaveBar changed={list.changed} pending={list.pending} onReset={list.reset} />
              <ManagersCard roles={list.roles} />
            </form>
            <Preview list={list} />
          </div>
        )}
      </Load>
    </Page>
  );
}
