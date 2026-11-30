export function RoleDot({ color }: { color?: string }) {
  const plain = !color || color === "#000000";
  return <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: plain ? "#8e95a5" : color }} />;
}
