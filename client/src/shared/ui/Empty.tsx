import { Inbox } from "lucide-react";

export function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center text-muted">
      <Inbox aria-hidden size={28} strokeWidth={1.5} />
      <p className="max-w-sm text-[13px]">{text}</p>
    </div>
  );
}
