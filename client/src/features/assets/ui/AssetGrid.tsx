import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Empty } from "@/shared/ui/Empty";
import { useAssetActions, type Asset, type AssetKind } from "../hooks/useAssets";
import { EmojiImport } from "./EmojiImport";
import { SoundPlayer } from "./SoundPlayer";
import { UploadForm } from "./UploadForm";
import { askText } from "@/shared/utils/dialog";

export function AssetGrid({ kind, items }: { kind: AssetKind; items: Asset[] }) {
  const actions = useAssetActions();

  return (
    <>
      <Card title={`Add ${kind === "sounds" ? "a sound" : kind === "emojis" ? "an emoji" : "a sticker"}`}><UploadForm kind={kind} /></Card>
      {kind === "emojis" && <EmojiImport />}
      <Card title={`${items.length} ${kind}`}>
        {items.length === 0 ? <Empty text={`No ${kind} yet.`} /> : (
          <ul className={`grid gap-3 ${kind === "sounds" ? "sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"}`}>
            {items.map((item) => (
              <li key={item.id} className="flex flex-col items-center gap-2 rounded-xl bg-raised p-3">
                {kind === "sounds"
                  ? <SoundPlayer name={item.name} url={item.url} />
                  : <img src={item.url} alt="" loading="lazy" className={kind === "emojis" ? "size-12 object-contain" : "size-24 object-contain"} />}
                <span className="w-full truncate text-center text-[13px] font-medium">{item.name}</span>
                <span className="flex gap-1">
                  {kind === "emojis" && (
                    <Button small tone="ghost" aria-label={`Rename ${item.name}`} disabled={actions.pending} onClick={async () => {
                      const name = await askText("New emoji name", item.name);
                      if (name) actions.rename(item.id, name);
                    }}><Pencil size={14} /></Button>
                  )}
                  <Button small tone="ghost" aria-label={`Delete ${item.name}`} disabled={actions.pending} onClick={() => actions.remove(kind, item)}><Trash2 size={14} /></Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
