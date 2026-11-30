import { useState } from "react";
import type { Config } from "@/features/settings/api/config.types";
import type { Overview } from "@/shared/api/server.api";
import { Card } from "@/shared/ui/Card";
import { Field } from "@/shared/ui/Field";
import { botId, useAddBot } from "../hooks/useAddBot";
import { usePartners } from "../hooks/usePartners";
import { CATALOG, LINKS, OTHER_PERMISSIONS } from "../state/catalog";
import { BotRow } from "./BotRow";
import { SapphireCard } from "./SapphireCard";
import { WickCard } from "./WickCard";

export function BotList({ config, present }: { config: Config; present: Overview["partners"] }) {
  const add = useAddBot(config.security);
  const partners = usePartners(config);
  const [pasted, setPasted] = useState("");
  const id = botId(pasted);

  return (
    <>
      <WickCard add={add} />
      <SapphireCard present={present.sapphire} add={add} partners={partners} />
      <Card title="Popular bots" hint="First press Allow, then Add to server. On Discord's screen, check the bot's name before you approve it.">
        <ul className="divide-y divide-line">{CATALOG.map((bot) => <BotRow key={bot.id} bot={bot} add={add} />)}</ul>
      </Card>
      <Card title="Any other bot" hint="Paste its application ID or invite link. It is added with basic chat permissions, which you can change later.">
        <Field label="Bot ID or invite link"><input value={pasted} onChange={(event) => setPasted(event.target.value)} /></Field>
        {id && <ul><BotRow bot={{ name: "This bot", kind: "Custom", hint: `ID ${id}`, id, page: `https://discord.com/users/${id}`, permissions: OTHER_PERMISSIONS }} add={add} /></ul>}
      </Card>
      <Card title="Find more">
        <ul className="flex flex-col gap-2">{LINKS.map((link) => <li key={link.url}><a className="font-medium text-accent" href={link.url} target="_blank" rel="noreferrer">{link.name}</a> <span className="text-[13px] text-muted">{link.hint}</span></li>)}</ul>
      </Card>
    </>
  );
}
