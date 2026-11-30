const MEDALS = ["bg-amber-400/20 text-amber-300 ring-amber-400/50", "bg-slate-300/20 text-slate-200 ring-slate-300/50", "bg-orange-500/20 text-orange-300 ring-orange-500/50"];

/** A position number, gold, silver and bronze for the first three. */
export function Rank({ index }: { index: number }) {
  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-bold ring-1 ring-inset ${MEDALS[index] ?? "bg-raised text-muted ring-line"}`}>
      {index + 1}
    </span>
  );
}
