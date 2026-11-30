import { Check } from "@/shared/ui/Check";
import type { useSetup } from "../hooks/useSetup";
import { ITEMS } from "../state/packs";
import { ItemRow } from "./ItemRow";
import { WickLink } from "./WickLink";
import { ImageInput } from "@/features/pictures/ui/ImageInput";

interface Props {
  pack: { key: string; title: string; hint: string };
  setup: ReturnType<typeof useSetup>;
}

export function PackRow({ pack, setup }: Props) {
  const on = setup.picked.includes(pack.key);
  const items = ITEMS[pack.key];

  return (
    <div>
      <Check label={pack.title} hint={pack.hint} checked={on} onChange={(next) => setup.toggle(pack.key, next)} />
      {on && items && (
        <details className="pb-2.5">
          <summary className="cursor-pointer text-[13px] font-medium text-accent">Choose and rename</summary>
          <ul className="mt-2 flex flex-col gap-2">{items.map((item) => <ItemRow key={item} item={item} setup={setup} />)}</ul>
        </details>
      )}
      {on && pack.key === "verification" && <WickLink />}
      {on && pack.key === "startup" && (
        <div className="mb-2.5 flex flex-col gap-2">
          <textarea className="w-full" rows={6} maxLength={2000} aria-label="Startup message" value={setup.startup} onChange={(event) => setup.setStartup(event.target.value)} />
          <ImageInput label="Startup picture" value={setup.startupImage} onChange={setup.setStartupImage} />
        </div>
      )}
    </div>
  );
}
