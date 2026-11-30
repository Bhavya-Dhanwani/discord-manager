import type { LucideIcon } from "lucide-react";
import CountUp from "@/shared/ui/CountUp";

export function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: LucideIcon; tone: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 xl:flex-row xl:items-center xl:gap-3">
      <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone}`}><Icon aria-hidden size={19} /></span>
      <div className="min-w-0">
        <dd className="text-xl font-semibold leading-tight"><CountUp to={value} duration={0.8} separator="," /></dd>
        <dt className="text-[13px] text-muted">{label}</dt>
      </div>
    </div>
  );
}
