import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { StaffList } from "./StaffList";

export function StaffPage() {
  return (
    <Page title="Staff" description="Departments, ranks, points and strikes. Staff are managed with /staff in Discord.">
      <StaffList />
      <Settings sections={["staff"]} />
    </Page>
  );
}
