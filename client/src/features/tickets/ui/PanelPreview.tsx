import type { TicketType } from "@/features/settings/api/config.types";
import { BUTTON_COLORS } from "../state/colors";
import { usePictureSource } from "@/features/pictures/hooks/usePictures";

interface Props {
  title: string;
  description: string;
  bannerUrl: string;
  types: TicketType[];
}

export function PanelPreview({ title, description, bannerUrl, types }: Props) {
  const banner = usePictureSource(bannerUrl);

  return (
    <div className="overflow-hidden rounded-lg border-l-4 border-[#5865f2] bg-[#2b2d31] p-4 text-[#dbdee1]">
      {/* the browser may block pictures from other sites, which only affects this preview */}
      {banner && <img src={banner} alt="" className="mb-3 max-h-40 w-full rounded-lg object-cover" />}
      <h3 className="text-lg font-bold text-white">{title}</h3>
      <p className="whitespace-pre-line text-[14px]">{description}</p>
      <hr className="my-3 border-white/10" />
      <ul className="flex flex-col gap-1">
        {types.map((type, index) => (
          <li key={index}>
            <p className="font-semibold">{type.emoji} {type.label}</p>
            <p className="text-[12px] text-[#949ba4]">{type.description || "Open a ticket"}</p>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        {types.map((type, index) => (
          <span key={index} className={`rounded-lg px-4 py-2 text-[14px] font-medium text-white ${BUTTON_COLORS[type.color]}`}>{type.emoji} {type.label}</span>
        ))}
      </div>
    </div>
  );
}
