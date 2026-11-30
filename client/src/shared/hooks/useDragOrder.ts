import { useState, type DragEvent } from "react";

/** Native drag and drop for reordering a list of ids. */
export function useDragOrder(ids: string[], onReorder: (ids: string[], movedId: string, targetId: string) => void) {
  const [dragged, setDragged] = useState("");
  const [over, setOver] = useState("");

  const end = () => {
    setDragged("");
    setOver("");
  };

  return {
    dragged,
    over,
    /** Props for one draggable row. */
    row: (id: string, enabled = true) => ({
      draggable: enabled,
      onDragStart: (event: DragEvent) => {
        // Firefox only starts a drag when some data is set
        event.dataTransfer.setData("text/plain", id);
        setDragged(id);
      },
      onDragOver: (event: DragEvent) => {
        if (!dragged) return;
        event.preventDefault();
        setOver(id);
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        if (dragged && dragged !== id) {
          // dropping lower in the list lands after the target, higher lands before it
          const next = ids.filter((item) => item !== dragged);
          const after = ids.indexOf(dragged) < ids.indexOf(id);
          next.splice(next.indexOf(id) + (after ? 1 : 0), 0, dragged);
          onReorder(next, dragged, id);
        }
        end();
      },
      onDragEnd: end,
    }),
  };
}
