import { Trash2, Upload } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { usePictures, usePictureSource } from "../hooks/usePictures";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Chooses a picture: upload one, pick an earlier upload, or paste a link. */
export function ImageInput({ label, value, onChange }: Props) {
  const pictures = usePictures();
  const source = usePictureSource(value);
  const uploaded = value.startsWith("img:");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={`${label}: uploaded pictures`} className="!w-auto min-w-40" value={uploaded ? value : ""} onChange={(event) => onChange(event.target.value)}>
          <option value="">{value && !uploaded ? "Web link" : "No picture"}</option>
          {pictures.images.map((image) => <option key={image.id} value={`img:${image.id}`}>{image.name}</option>)}
        </select>
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium ring-1 ring-inset ring-line focus-within:ring-accent hover:bg-hover">
          <Upload size={14} /> {pictures.busy ? "Working…" : "Upload"}
          <input type="file" className="sr-only" accept="image/png,image/jpeg,image/gif,image/webp" disabled={pictures.busy} onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            const chosen = file && await pictures.upload(file);
            if (chosen) onChange(chosen);
          }} />
        </label>
        {value && <Button small tone="ghost" onClick={() => onChange("")}>Clear</Button>}
        {uploaded && <Button small tone="ghost" aria-label={`Delete the uploaded ${label}`} onClick={() => pictures.remove(value.slice(4), () => onChange(""))}><Trash2 size={14} /></Button>}
      </div>
      {!uploaded && <input aria-label={`${label}: link`} type="url" pattern="https://.*" placeholder="or paste a link: https://…" value={value} onChange={(event) => onChange(event.target.value.trim())} />}
      {source && <img src={source} alt="" className="max-h-40 max-w-full self-start rounded-lg" />}
      {pictures.error && <p role="alert" className="text-[13px] text-danger">{pictures.error}</p>}
    </div>
  );
}
