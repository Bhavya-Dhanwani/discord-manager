import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { PostButtonCard } from "@/shared/ui/PostButtonCard";
import { ResetRules } from "./ResetRules";

export function RulesPage() {
  return (
    <Page title="Rules" description="Edit your rule book, save it, then post it. Posting again updates the same messages.">
      <PostButtonCard title="Post or update the rules" hint="Save your changes first, then pick your rules channel." url="/rules/post" label="Post rules" />
      <Settings sections={["rules"]} />
      <ResetRules />
    </Page>
  );
}
