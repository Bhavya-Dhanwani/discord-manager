import { useAction } from "@/shared/hooks/useAction";
import { useServerData } from "@/shared/hooks/useServerData";
import { toastStore } from "@/shared/utils/toast";
import { askConfirm } from "@/shared/utils/dialog";

export interface Asset {
  id: string;
  name: string;
  url: string;
}

export interface Assets {
  server: {
    name: string;
    description: string;
    iconUrl: string | null;
    bannerUrl: string | null;
    verificationLevel: number;
    systemChannelId: string | null;
    afkChannelId: string | null;
    boostLevel: number;
    features: string[];
  };
  emojis: Asset[];
  stickers: Asset[];
  sounds: Asset[];
}

export type AssetKind = "emojis" | "stickers" | "sounds";

/** Reads a chosen file as a data URL, refusing files over the limit. */
export function readFile(file: File, maxKb: number) {
  return new Promise<string>((resolve, reject) => {
    if (file.size > maxKb * 1024) return reject(new Error(`${file.name} is larger than ${maxKb} KB.`));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
}

export const useAssets = () => useServerData<Assets>("/assets");

export function useAssetActions() {
  const action = useAction();
  return {
    pending: action.isPending,
    saveServer: (body: object) => action.mutate({ method: "patch", url: "/assets/server", body }),
    /** Sends a picture for the server icon or banner. */
    setPicture: (field: "icon" | "banner", file: File) =>
      readFile(file, 2048).then(
        (data) => action.mutate({ method: "patch", url: "/assets/server", body: { [field]: data } }),
        (error: Error) => toastStore.show(error.message, true),
      ),
    add: (kind: AssetKind, body: object, done: () => void) => action.mutate({ method: "post", url: `/assets/${kind}`, body }, { onSuccess: done }),
    rename: (id: string, name: string) => action.mutate({ method: "patch", url: `/assets/emojis/${id}`, body: { name } }),
    remove: (kind: AssetKind, asset: Asset) => {
      void askConfirm(`Delete ${asset.name}? This cannot be undone.`).then((yes) => { if (yes) action.mutate({ method: "delete", url: `/assets/${kind}/${asset.id}` }); });
    },
  };
}
