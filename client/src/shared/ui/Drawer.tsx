import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useDialog } from "@/shared/hooks/useDialog";
import { Button } from "./Button";

interface Props {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/** A panel sliding over the right side, built on the native dialog for focus handling. */
export function Drawer({ title, onClose, children }: Props) {
  const ref = useDialog(onClose);
  return (
    <dialog ref={ref} onClose={onClose} className="m-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-line bg-surface p-0 text-text backdrop:bg-black/60">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">{title}</div>
          <Button tone="ghost" small aria-label="Close" onClick={onClose}><X size={18} /></Button>
        </header>
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
