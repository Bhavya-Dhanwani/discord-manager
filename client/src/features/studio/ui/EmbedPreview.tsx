import type { Embed } from "../api/studio.types";

const picture = (url: string) => url.startsWith("https://");

export function EmbedPreview({ embed }: { embed: Embed }) {
  return (
    <div className="max-w-md rounded border-l-4 bg-[#2b2d31] p-3" style={{ borderLeftColor: embed.color }}>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          {embed.author && <p className="break-words text-[13px] font-semibold text-white">{embed.author}</p>}
          {embed.title && <p className={`break-words font-semibold ${embed.url ? "text-[#00a8fc]" : "text-white"}`}>{embed.title}</p>}
          {embed.description && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{embed.description}</p>}
          {embed.fields.length > 0 && (
            <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {embed.fields.map((field, index) => (
                <div key={index} className={field.inline ? "min-w-24 flex-1" : "w-full"}>
                  <dt className="break-words text-[13px] font-semibold text-white">{field.name}</dt>
                  <dd className="whitespace-pre-wrap break-words text-[13px]">{field.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {picture(embed.thumbnail) && <img src={embed.thumbnail} alt="" className="size-16 shrink-0 rounded object-cover" />}
      </div>
      {picture(embed.image) && <img src={embed.image} alt="" className="mt-3 max-h-60 w-full rounded object-cover" />}
      {embed.footer && <p className="mt-2 break-words text-[12px] text-[#949ba4]">{embed.footer}</p>}
    </div>
  );
}
