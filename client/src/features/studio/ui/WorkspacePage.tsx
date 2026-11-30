import { useState } from "react";
import { Page } from "@/shared/ui/Page";
import { Tabs } from "@/shared/ui/Tabs";
import { ConnectionsTab } from "./ConnectionsTab";
import { MessagesTab } from "./MessagesTab";
import { WebhooksTab } from "./WebhooksTab";

const TABS = ["messages", "webhooks", "connections"] as const;

export function WorkspacePage() {
  const [tab, setTab] = useState<typeof TABS[number]>("messages");

  return (
    <Page wide title="Workspace" description="Design, send and edit messages, manage webhooks and connect outside apps.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === "messages" && <MessagesTab />}
      {tab === "webhooks" && <WebhooksTab />}
      {tab === "connections" && <ConnectionsTab />}
    </Page>
  );
}
