import { FolderPlus, Plus } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Empty } from "@/shared/ui/Empty";
import { Load } from "@/shared/ui/Load";
import { Page } from "@/shared/ui/Page";
import { useChannels } from "../hooks/useChannels";
import { ChannelEditor } from "./ChannelEditor";
import { ChannelTree } from "./ChannelTree";
import { NewChannel } from "./NewChannel";

export function ChannelsPage() {
  const channels = useChannels();
  const creating = channels.selectedId === "new";

  return (
    <Page
      wide
      title="Channels"
      description="Drag to reorder or move between categories. Pick a channel to set who can use it."
      action={
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => channels.startNew("category")}><FolderPlus size={16} /> New category</Button>
          <Button tone="primary" onClick={() => channels.startNew()}><Plus size={16} /> New channel</Button>
        </div>
      }
    >
      <Load query={channels.query}>
        {() => (
          <div className="grid items-start gap-4 md:grid-cols-[15rem_1fr] xl:grid-cols-[18rem_1fr]">
            <ChannelTree channels={channels.ordered} selectedId={channels.selectedId} onSelect={channels.setSelectedId} onReorder={channels.reorder} onAdd={(parentId) => channels.startNew("text", parentId)} moving={channels.moving} />
            <div className={channels.selectedId ? "order-first min-w-0 md:order-none" : "min-w-0"}>
              {creating ? <NewChannel key={`${channels.preset.type}:${channels.preset.parentId}`} preset={channels.preset} onClose={() => channels.setSelectedId(null)} />
                : channels.selected ? <ChannelEditor key={channels.selected.id} channel={channels.selected} onClose={() => channels.setSelectedId(null)} />
                : <div className="hidden rounded-xl border border-dashed border-line md:block"><Empty text="Choose a channel on the left, or create a new one." /></div>}
            </div>
          </div>
        )}
      </Load>
    </Page>
  );
}
