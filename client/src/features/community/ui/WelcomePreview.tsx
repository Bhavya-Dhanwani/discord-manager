import type { Section } from "@/features/settings/api/config.types";
import { usePictureSource } from "@/features/pictures/hooks/usePictures";

/** The welcome message as a new member would see it. */
export function WelcomePreview({ draft, server, count }: { draft: Section; server: string; count: number }) {
  const fill = (key: string) => String(draft[key] ?? "")
    .replaceAll("{user}", "@NewMember").replaceAll("{name}", "NewMember").replaceAll("{server}", server).replaceAll("{count}", String(count));
  const color = String(draft.color);
  const own = usePictureSource(String(draft.imageUrl ?? ""));

  return (
    <section aria-label="Preview" className="rounded-xl border border-line bg-[#313338] p-4 text-[#dbdee1]">
      {fill("content") && <p className="mb-2 whitespace-pre-wrap break-words text-sm">{fill("content")}</p>}
      <div className="max-w-md rounded border-l-4 bg-[#2b2d31] p-3" style={{ borderLeftColor: color }}>
        <div className="flex gap-3">
          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold text-white">{fill("title")}</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{fill("message")}</p>
          </div>
          {Boolean(draft.showAvatar) && <span className="size-14 shrink-0 rounded-full bg-muted/50" />}
        </div>
        {draft.image === "card" && (
          <div className="mt-3 flex flex-col items-center gap-1 rounded-lg border-t-4 bg-[#121419] py-4" style={{ borderTopColor: color }}>
            <span className="size-16 rounded-full border-4 bg-[#272a2f]" style={{ borderColor: color }} />
            <p className="font-bold text-white">Welcome, NewMember</p>
            <p className="text-[12px] text-muted">Member #{count} of {server}</p>
          </div>
        )}
        {draft.image === "link" && own && <img src={own} alt="" className="mt-3 max-h-60 w-full rounded-lg object-cover" />}
        {fill("footer") && <p className="mt-2 text-[12px] text-[#949ba4]">{fill("footer")}</p>}
      </div>
    </section>
  );
}
