import { useState } from "react";
import { useServer } from "@/shared/hooks/useServer";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { Tabs } from "@/shared/ui/Tabs";
import { useAssets } from "../hooks/useAssets";
import { AssetGrid } from "./AssetGrid";
import { ServerProfile } from "./ServerProfile";

const TABS = ["server", "emojis", "stickers", "sounds"] as const;

export function AssetsPage() {
  const [tab, setTab] = useState<typeof TABS[number]>("server");
  const assets = useAssets();
  const { overview } = useServer();

  return (
    <Page wide title="Server and assets" description="The server's name and pictures, emojis, stickers and soundboard.">
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      <Load query={overview}>
        {({ channels }) => (
          <Load query={assets}>
            {(data) => tab === "server"
              ? <ServerProfile key={data.server.name} server={data.server} channels={channels} />
              : <AssetGrid key={tab} kind={tab} items={data[tab]} />}
          </Load>
        )}
      </Load>
    </Page>
  );
}
