import { TriangleAlert } from "lucide-react";

interface Props {
  problems: string[];
  inviteUrl: string;
}

/** What stops the bot working fully, folded away behind a single line. */
export function Problems({ problems, inviteUrl }: Props) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-warn/50 bg-warn/10 p-4 sm:flex-row sm:items-start">
      <TriangleAlert aria-hidden className="shrink-0 text-warn" size={20} />
      <details className="min-w-0 flex-1">
        <summary className="font-semibold">The bot is missing some access ({problems.length}). Show details</summary>
        <ul className="mt-2 list-disc pl-4 text-[13px]">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
      </details>
      <a href={inviteUrl} target="_blank" rel="noreferrer" className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-warn px-3.5 text-[13px] font-semibold text-black hover:brightness-110">
        Grant full access
      </a>
    </div>
  );
}
