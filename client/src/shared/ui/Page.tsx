import type { ReactNode } from "react";
import { usePageSection } from "@/shared/hooks/usePageSection";

interface Props {
  title: string;
  description: string;
  action?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}

export function Page({ title, description, action, wide, children }: Props) {
  const section = usePageSection();

  return (
    <div className={`mx-auto flex w-full flex-col gap-5 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          {section && <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${section.tone.chip}`}><section.icon aria-hidden size={23} /></span>}
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
            <p className="text-muted">{description}</p>
          </div>
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}
