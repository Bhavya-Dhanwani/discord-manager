import { Upload } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Field } from "@/shared/ui/Field";
import type { AssetKind } from "../hooks/useAssets";
import { useUpload } from "../hooks/useUpload";

export function UploadForm({ kind }: { kind: AssetKind }) {
  const upload = useUpload(kind);

  return (
    <form onSubmit={upload.submit} className="flex flex-col gap-3">
      <label
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); upload.choose(event.dataTransfer.files[0]); }}
        className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-line px-4 py-7 text-center hover:border-accent has-[:focus-visible]:border-accent"
      >
        <Upload aria-hidden className="text-accent-text" size={24} />
        <span className="font-medium">{upload.file ? upload.file.name : "Drop a file here or click to choose"}</span>
        <span className="text-[13px] text-muted">{upload.rules.help}</span>
        <input type="file" className="sr-only" accept={upload.rules.accept} onChange={(event) => { upload.choose(event.target.files?.[0]); event.target.value = ""; }} />
      </label>
      {upload.file && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Name"><input required minLength={2} maxLength={30} value={upload.name} onChange={(event) => upload.setName(event.target.value)} /></Field>
          </div>
          {kind === "stickers" && (
            <div className="sm:w-28">
              <Field label="Emoji tag"><input required maxLength={30} value={upload.tag} onChange={(event) => upload.setTag(event.target.value)} /></Field>
            </div>
          )}
          <Button type="submit" tone="primary" disabled={upload.pending}>{upload.pending ? "Uploading…" : "Upload"}</Button>
        </div>
      )}
    </form>
  );
}
