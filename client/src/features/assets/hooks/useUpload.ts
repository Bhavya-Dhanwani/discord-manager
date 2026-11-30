import { useState, type FormEvent } from "react";
import { toastStore } from "@/shared/utils/toast";
import { readFile, useAssetActions, type AssetKind } from "./useAssets";

const RULES = {
  emojis: { accept: "image/png,image/jpeg,image/gif,image/webp", maxKb: 256, field: "image", help: "PNG, JPG or GIF up to 256 KB" },
  stickers: { accept: "image/png,image/gif", maxKb: 512, field: "image", help: "320×320 PNG or GIF up to 512 KB" },
  sounds: { accept: "audio/mpeg,audio/ogg", maxKb: 512, field: "file", help: "MP3 or OGG up to 512 KB and 5 seconds" },
};

/** The form for adding one emoji, sticker or sound. */
export function useUpload(kind: AssetKind) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [tag, setTag] = useState("🙂");
  const actions = useAssetActions();
  const rules = RULES[kind];

  return {
    file,
    name,
    tag,
    setName,
    setTag,
    rules,
    pending: actions.pending,
    /** Takes a picked or dropped file and suggests a name from it. */
    choose: (picked: File | undefined) => {
      if (!picked) return;
      setFile(picked);
      setName((current) => current || picked.name.replace(/\.\w+$/, "").replace(/\W+/g, "_").slice(0, 30));
    },
    submit: (event: FormEvent) => {
      event.preventDefault();
      if (!file) return;
      readFile(file, rules.maxKb).then(
        (data) => actions.add(kind, { name, [rules.field]: data, ...(kind === "stickers" && { tag }) }, () => { setFile(null); setName(""); }),
        (error: Error) => toastStore.show(error.message, true),
      );
    },
  };
}
