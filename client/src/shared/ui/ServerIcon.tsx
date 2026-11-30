interface Props {
  name: string;
  url?: string | null;
  small?: boolean;
  large?: boolean;
}

export function ServerIcon({ name, url, small, large }: Props) {
  const size = large ? "size-16 rounded-2xl text-2xl" : small ? "size-7 rounded-lg text-[13px]" : "size-9 rounded-xl";
  return url
    ? <img src={url} alt="" className={`shrink-0 ${size}`} />
    : <span aria-hidden className={`grid shrink-0 place-items-center bg-accent font-semibold text-white ${size}`}>{name[0]}</span>;
}
