import type { Account } from "../hooks/useAlts";

export function AccountChip({ account }: { account: Account }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-raised p-2.5">
      {account.avatarUrl ? <img src={account.avatarUrl} alt="" className="size-9 shrink-0 rounded-full" /> : <span className="size-9 shrink-0 rounded-full bg-hover" />}
      <div className="min-w-0">
        <p className="truncate font-medium">{account.name} {account.banned && <span className="rounded bg-danger/15 px-1.5 text-[11px] font-semibold text-danger">Banned</span>}</p>
        <p className="truncate text-[12px] text-muted">{account.createdAt ? `Created ${new Date(account.createdAt).toLocaleDateString()}` : account.id}</p>
      </div>
    </div>
  );
}
