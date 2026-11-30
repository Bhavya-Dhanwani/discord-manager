import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { useSignOut } from "@/features/auth/hooks/useSignOut";
import { Button } from "@/shared/ui/Button";
import { useBots } from "../hooks/useBots";
import { AddBot } from "./AddBot";
import { BotCard } from "./BotCard";

export function BotsPage() {
  const bots = useBots();
  const account = useSignOut();

  return (
    <main className="px-4 py-8">
      <Page title="Your bots" description="Pick a server to manage, or connect another bot.">
        <div className="flex items-center justify-between gap-3 text-sm text-muted">
          <span>Signed in as {account.name}</span>
          <Button onClick={account.signOut}>Sign out</Button>
        </div>
        <Load query={bots}>{({ bots }) => bots.map((bot) => <BotCard key={bot.id} bot={bot} />)}</Load>
        <AddBot />
      </Page>
    </main>
  );
}
