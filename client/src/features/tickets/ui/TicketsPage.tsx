import { useState } from "react";
import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { Tabs } from "@/shared/ui/Tabs";
import { PanelDesigner } from "./PanelDesigner";
import { StaffBoard } from "./StaffBoard";
import { TicketList } from "./TicketList";

const TABS = ["tickets", "leaderboard", "panel", "settings"] as const;

export function TicketsPage() {
  const [tab, setTab] = useState<typeof TABS[number]>("tickets");

  return (
    <Page wide title="Tickets" description="Private help threads that staff claim from your alerts channel.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === "tickets" && <TicketList />}
      {tab === "leaderboard" && <StaffBoard />}
      {tab === "panel" && <PanelDesigner />}
      {tab === "settings" && <Settings sections={["tickets"]} />}
    </Page>
  );
}
