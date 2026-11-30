import { useEffect, useRef, useState } from "react";

/** Open state, search text and click-outside closing for a drop-down list. */
export function usePicker() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      const outside = event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node);
      if (outside) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return {
    ref,
    open,
    search,
    setSearch,
    toggle: () => { setSearch(""); setOpen((current) => !current); },
  };
}
