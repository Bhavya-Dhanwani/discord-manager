import { ImagePlus } from "lucide-react";
import { useAssetActions } from "../hooks/useAssets";

interface Props {
  field: "icon" | "banner";
  label: string;
  url: string | null;
}

export function PictureField({ field, label, url }: Props) {
  const actions = useAssetActions();
  const shape = field === "icon" ? "size-28 rounded-3xl" : "h-28 w-full rounded-xl";

  return (
    <label className="group flex cursor-pointer flex-col gap-2">
      <span className="font-medium">{label}</span>
      <span className={`relative grid place-items-center overflow-hidden bg-raised ring-1 ring-inset ring-line group-hover:ring-accent group-has-[:focus-visible]:ring-accent ${shape}`}>
        {url && <img src={url} alt="" className="absolute inset-0 size-full object-cover" />}
        <span className={`relative rounded-lg bg-black/70 p-2 ${url ? "opacity-0 group-hover:opacity-100" : ""}`}><ImagePlus aria-hidden size={20} /></span>
      </span>
      <input
        type="file"
        className="sr-only"
        accept="image/png,image/jpeg,image/gif,image/webp"
        disabled={actions.pending}
        onChange={(event) => { const file = event.target.files?.[0]; if (file) actions.setPicture(field, file); event.target.value = ""; }}
      />
    </label>
  );
}
