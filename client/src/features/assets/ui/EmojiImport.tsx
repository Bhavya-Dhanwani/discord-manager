import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { useEmojiImport } from "../hooks/useEmojiImport";

export function EmojiImport() {
  const form = useEmojiImport();

  return (
    <Card title="Copy emojis from codes" hint="One per line: <:name:id>, or name and id. Only copy emojis you have the right to use.">
      <form className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); form.run(); }}>
        <textarea aria-label="Emoji codes" rows={4} required maxLength={4000} placeholder="<:party:123456789012345678>" value={form.codes} onChange={(event) => form.setCodes(event.target.value)} />
        <Button type="submit" tone="primary" className="self-start" disabled={form.pending}>{form.pending ? "Copying…" : "Copy into this server"}</Button>
      </form>
    </Card>
  );
}
