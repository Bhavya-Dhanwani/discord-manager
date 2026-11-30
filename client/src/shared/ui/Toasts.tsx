import { useSyncExternalStore } from "react";
import { toastStore } from "@/shared/utils/toast";

export function Toasts() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get);
  return (
    <div aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2">
      {toasts.map((toast) => (
        <p key={toast.id} className={`max-w-sm rounded-md border bg-raised px-4 py-2.5 text-sm ${toast.failed ? "border-danger" : "border-ok"}`}>
          {toast.text}
        </p>
      ))}
    </div>
  );
}
