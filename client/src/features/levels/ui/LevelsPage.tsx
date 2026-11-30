import { useState } from "react";
import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { Tabs } from "@/shared/ui/Tabs";
import { Accounts } from "./Accounts";
import { Leaderboard } from "./Leaderboard";

const TABS = ["Leaderboard", "Account age", "Settings"] as const;

export function LevelsPage() {
  // which tab is open is purely visual, so it stays in the page
  const [tab, setTab] = useState<typeof TABS[number]>("Leaderboard");

  return (
    <Page title="Levels and members" description="See who is most active and how old accounts are.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === "Leaderboard" && <Leaderboard />}
      {tab === "Account age" && <Accounts />}
      {tab === "Settings" && <Settings sections={["xp"]} />}
    </Page>
  );
}
