import type { useSetup } from "../hooks/useSetup";

export function ItemRow({ item, setup }: { item: string; setup: ReturnType<typeof useSetup> }) {
  const wanted = setup.wanted(item);

  return (
    <li className="flex items-center gap-3">
      <input type="checkbox" className="size-4 shrink-0 accent-accent" aria-label={`Create ${item}`} checked={wanted} onChange={(event) => setup.want(item, event.target.checked)} />
      <span className={`w-44 shrink-0 truncate text-[13px] ${wanted ? "" : "text-muted line-through"}`}>{item}</span>
      <input className="min-w-0 flex-1" aria-label={`Name for ${item}`} placeholder={item} maxLength={80} disabled={!wanted} value={setup.nameOf(item)} onChange={(event) => setup.rename(item, event.target.value)} />
    </li>
  );
}
