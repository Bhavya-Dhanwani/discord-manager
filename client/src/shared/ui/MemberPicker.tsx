import { useMemberSearch } from "@/shared/hooks/useMemberSearch";

interface Props {
  label: string;
  onPick: (id: string, name: string) => void;
}

/** Choose a member by typing their name. */
export function MemberPicker({ label, onPick }: Props) {
  const members = useMemberSearch();
  const pick = (id: string, name: string) => {
    onPick(id, name);
    members.setSearch("");
  };
  const row = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-hover";

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <input
        type="search" aria-label={label} placeholder={label} autoComplete="off" value={members.search}
        onChange={(event) => members.setSearch(event.target.value)}
        // Enter picks the first match instead of saving the form around this box
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (members.found[0]) pick(members.found[0].id, members.found[0].name); } }}
      />
      {(members.found.length > 0 || members.typedId || members.empty) && (
        <ul className="max-h-60 overflow-y-auto rounded-lg border border-line bg-raised p-1">
          {members.found.map((member) => (
            <li key={member.id}>
              <button type="button" className={row} onClick={() => pick(member.id, member.name)}>
                <img src={member.avatarUrl} alt="" className="size-6 rounded-full" />
                <span className="min-w-0 flex-1 truncate">{member.name} <span className="text-[12px] text-muted">@{member.tag}</span></span>
              </button>
            </li>
          ))}
          {members.typedId && <li><button type="button" className={row} onClick={() => pick(members.typedId, members.typedId)}>Use this ID (not in the server)</button></li>}
          {members.empty && <li className="px-2.5 py-2 text-[13px] text-muted">Nobody found</li>}
        </ul>
      )}
    </div>
  );
}
