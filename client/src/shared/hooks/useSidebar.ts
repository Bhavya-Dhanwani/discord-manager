import { useState } from "react";

/** Whether the navigation drawer is open on small screens. */
export function useSidebar() {
  const [open, setOpen] = useState(false);
  return { open, toggle: () => setOpen((current) => !current), close: () => setOpen(false) };
}
