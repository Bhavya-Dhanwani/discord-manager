import { Button } from "./Button";

interface Props {
  changed: boolean;
  pending: boolean;
  onReset: () => void;
}

/** Appears at the bottom of the screen only while there is something to save. */
export function SaveBar({ changed, pending, onReset }: Props) {
  if (!changed && !pending) return null;
  return (
    <div className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/50 bg-raised px-4 py-3">
      <span className="font-medium">You have unsaved changes</span>
      <span className="flex gap-2">
        <Button tone="ghost" onClick={onReset}>Discard</Button>
        <Button type="submit" tone="primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
      </span>
    </div>
  );
}
