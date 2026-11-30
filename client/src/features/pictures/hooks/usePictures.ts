import { useQuery } from "@tanstack/react-query";
import { get, send } from "@/shared/api/axiosClient";
import { useAction } from "@/shared/hooks/useAction";
import { useServer } from "@/shared/hooks/useServer";
import { useServerData } from "@/shared/hooks/useServerData";
import { askConfirm } from "@/shared/utils/dialog";
import { useState } from "react";

export interface UploadedPicture {
  id: string;
  name: string;
  size: number;
}

const read = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("Could not read that file."));
  reader.readAsDataURL(file);
});

/** The server's uploaded pictures, with adding and deleting. */
export function usePictures() {
  const { path } = useServer();
  const list = useServerData<{ images: UploadedPicture[]; limit: number }>("/images");
  const action = useAction();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return {
    images: list.data?.images ?? [],
    error,
    busy: busy || action.isPending,
    /** Uploads a file and returns the value that chooses it. */
    upload: async (file: File) => {
      setError("");
      if (file.size > 2 * 1024 * 1024) {
        setError("Pictures must be under 2 MB.");
        return null;
      }
      setBusy(true);
      try {
        const answer = await send<{ id: string }>("post", `${path}/images`, { name: file.name.slice(0, 60), image: await read(file) });
        await list.refetch();
        return `img:${answer.data.id}`;
      } catch (failure) {
        setError((failure as Error).message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    remove: async (id: string, done: () => void) => {
      if (!(await askConfirm("Delete this uploaded picture? Everything that uses it loses it.", "Delete"))) return;
      action.mutate({ method: "delete", url: `/images/${id}` }, { onSuccess: done });
    },
  };
}

/** Where a chosen picture can be shown from: a web link, or the upload fetched from the server. */
export function usePictureSource(chosen: string) {
  const { path, key } = useServer();
  const id = chosen.startsWith("img:") ? chosen.slice(4) : "";
  const found = useQuery({ queryKey: [...key, "image", id], queryFn: () => get<{ dataUrl: string }>(`${path}/images/${id}`), enabled: Boolean(id), staleTime: Infinity, retry: false });
  if (id) return found.data?.dataUrl ?? "";
  return chosen.startsWith("https://") ? chosen : "";
}
