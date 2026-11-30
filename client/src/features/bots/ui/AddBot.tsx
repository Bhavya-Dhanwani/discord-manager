import { useState } from "react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { useBotActions } from "../hooks/useBots";

export function AddBot() {
  const [token, setToken] = useState("");
  const { add } = useBotActions();

  return (
    <Card title="Connect a bot" hint="Your token is encrypted before it is saved and is never shown again.">
      <ol className="mb-4 list-decimal pl-5 text-sm text-muted">
        <li>
          Open the <a className="text-text underline" href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">Discord Developer Portal</a> and create an application.
        </li>
        <li>In the Bot tab, turn on <b>Server Members Intent</b> and <b>Message Content Intent</b>.</li>
        <li>Press <b>Reset Token</b>, copy it and paste it below.</li>
        <li>After connecting, use <b>Invite to server</b>.</li>
      </ol>
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate(token.trim(), { onSuccess: () => setToken("") });
        }}
      >
        <input type="password" aria-label="Bot token" placeholder="Paste bot token" autoComplete="off" required value={token} onChange={(event) => setToken(event.target.value)} />
        <Button type="submit" tone="primary" disabled={add.isPending} className="whitespace-nowrap">
          {add.isPending ? "Connecting…" : "Connect bot"}
        </Button>
      </form>
    </Card>
  );
}
