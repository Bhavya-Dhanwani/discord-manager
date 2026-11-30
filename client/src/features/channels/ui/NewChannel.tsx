import { Hash, Megaphone, MessagesSquare, Radio, Rows3, Volume2, X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Check } from "@/shared/ui/Check";
import { ChannelSelect } from "@/shared/ui/ChannelSelect";
import { Field } from "@/shared/ui/Field";
import { Load } from "@/shared/ui/Load";
import { useNewChannel } from "../hooks/useChannels";

const TYPES = [
  ["text", "Text", Hash], ["voice", "Voice", Volume2], ["forum", "Forum", MessagesSquare],
  ["announcement", "Announcement", Megaphone], ["stage", "Stage", Radio], ["category", "Category", Rows3],
] as const;

export function NewChannel({ preset, onClose }: { preset: { type: string; parentId: string }; onClose: () => void }) {
  const form = useNewChannel(preset);
  const { draft, set } = form;

  return (
    <Card title={draft.type === "category" ? "New category" : "New channel"} action={<Button tone="ghost" small aria-label="Close" onClick={onClose}><X size={16} /></Button>}>
      <Load query={form.overview}>
        {({ channels }) => (
          <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); form.create(); }}>
            <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <legend className="mb-2 font-medium">Type</legend>
              {TYPES.map(([type, label, Icon]) => (
                <button key={type} type="button" aria-pressed={draft.type === type} onClick={() => set({ type })} className={`flex flex-col items-center gap-1.5 rounded-lg py-3 text-[13px] font-medium ring-1 ring-inset ${draft.type === type ? "bg-accent/15 text-accent-text ring-accent/60" : "ring-line hover:bg-hover"}`}>
                  <Icon aria-hidden size={18} /> {label}
                </button>
              ))}
            </fieldset>
            <Field label="Name"><input required maxLength={100} value={draft.name} onChange={(event) => set({ name: event.target.value })} /></Field>
            {draft.type !== "category" && (
              <Field label="Category"><ChannelSelect channels={channels} kind="category" value={draft.parentId} onChange={(parentId) => set({ parentId })} /></Field>
            )}
            <Check label="Private" hint="Hidden from everyone until you allow roles under Permissions." checked={draft.hidden} onChange={(hidden) => set({ hidden })} />
            {(draft.type === "stage" || draft.type === "announcement") && <p className="text-[13px] text-muted">Discord only allows this kind in servers with Community turned on.</p>}
            <Button type="submit" tone="primary" disabled={form.pending} className="self-start">{draft.type === "category" ? "Create category" : "Create channel"}</Button>
          </form>
        )}
      </Load>
    </Card>
  );
}
