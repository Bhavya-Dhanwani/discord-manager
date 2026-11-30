import { useConfig } from "@/features/settings/hooks/useConfig";
import type { Form } from "@/features/settings/api/config.types";
import { Settings } from "@/features/settings/ui/Settings";
import { Page } from "@/shared/ui/Page";
import { PublishCard } from "./PublishCard";

export function FormsPage() {
  const config = useConfig();
  const saved = (config.data?.config.forms?.list ?? []) as Form[];

  return (
    <Page title="Forms" description="Build forms with your own questions, pictures and buttons, and post each one in a form channel.">
      <Settings sections={["forms"]} />
      {saved.map((form) => <PublishCard key={form.id} form={form} />)}
    </Page>
  );
}
