interface Props {
  name: string;
  detail?: string;
  avatarUrl?: string;
}

export function Person({ name, detail, avatarUrl }: Props) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {avatarUrl
        ? <img src={avatarUrl} alt="" className="size-9 shrink-0 rounded-full bg-raised" />
        : <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-raised font-semibold">{name[0]}</span>}
      <span className="min-w-0">
        <span className="block truncate font-medium">{name}</span>
        {detail && <span className="block truncate text-[12px] text-muted">{detail}</span>}
      </span>
    </span>
  );
}
