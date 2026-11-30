import { useEffect, useRef } from "react";

/** Opens a native dialog as a modal when mounted and closes it on a click outside. */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // the dialog element itself is only the target when its backdrop is clicked
    const outside = (event: MouseEvent) => { if (event.target === dialog) onClose(); };
    dialog.addEventListener("mousedown", outside);
    return () => dialog.removeEventListener("mousedown", outside);
  }, [onClose]);

  return ref;
}
