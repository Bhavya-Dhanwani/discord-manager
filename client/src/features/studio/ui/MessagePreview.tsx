import type { Design } from "../api/studio.types";
import { BUTTON_STYLES } from "../state/buttonStyles";
import { EmbedPreview } from "./EmbedPreview";

/** The message as Discord will show it. */
export function MessagePreview({ design, name }: { design: Design; name: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-[#313338] p-3 text-[#dbdee1]">
      <p className="text-[13px] font-semibold text-white">{name}</p>
      {design.content && <p className="whitespace-pre-wrap break-words text-sm">{design.content}</p>}
      {design.embeds.map((embed, index) => <EmbedPreview key={index} embed={embed} />)}
      {design.buttons.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {design.buttons.map((button, index) => (
            <span key={index} className={`rounded px-3 py-1.5 text-[13px] font-medium text-white ${BUTTON_STYLES[button.action === "link" ? "secondary" : button.color ?? "secondary"]}`}>
              {button.emoji} {button.label || "Button"}{(button.action ?? "link") === "link" && " ↗"}
            </span>
          ))}
        </div>
      )}
      {design.menu && <span className="max-w-md rounded border border-[#1e1f22] bg-[#1e1f22] px-3 py-2 text-[13px] text-[#949ba4]">{design.menu.placeholder || "Choose"} ▾</span>}
      {!design.content && !design.embeds.length && <p className="text-[13px] text-[#949ba4]">Nothing yet. Write a message or add a card.</p>}
    </div>
  );
}
