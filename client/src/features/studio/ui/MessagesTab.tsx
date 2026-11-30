import { Load } from "@/shared/ui/Load";
import { useComposer } from "../hooks/useComposer";
import { ChannelMessages } from "./ChannelMessages";
import { Composer } from "./Composer";
import { MessagePreview } from "./MessagePreview";
import { TemplateList } from "./TemplateList";

export function MessagesTab() {
  const composer = useComposer();

  return (
    <Load query={composer.overview}>
      {({ channels, roles }) => (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <Composer composer={composer} channels={channels} roles={roles} />
            <TemplateList composer={composer} />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <MessagePreview design={composer.design} name={composer.as.name || "Your bot"} />
            <ChannelMessages composer={composer} />
          </div>
        </div>
      )}
    </Load>
  );
}
