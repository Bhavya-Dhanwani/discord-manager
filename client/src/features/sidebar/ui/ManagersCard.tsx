import { Card } from "@/shared/ui/Card";
import { MultiPick } from "@/shared/ui/MultiPick";
import { useManagers } from "../hooks/useManagers";
import type { SidebarRole } from "../hooks/useSidebar";

export function ManagersCard({ roles }: { roles: SidebarRole[] }) {
  const managers = useManagers();
  if (!managers.open) return null;

  return (
    <Card title="Who may arrange it in Discord" hint="These roles can use /sidebar, only on roles below their own. The owner and administrators always can. Changes apply at once.">
      <fieldset disabled={managers.pending}>
        <MultiPick items={roles} selected={managers.chosen} onChange={managers.set} />
      </fieldset>
    </Card>
  );
}
