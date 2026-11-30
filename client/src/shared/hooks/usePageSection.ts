import { useLocation, useParams } from "react-router";
import { NAVIGATION } from "@/shared/utils/navigation";

/** The menu entry of the page being viewed, for its icon and colour. */
export function usePageSection() {
  const { pathname } = useLocation();
  const { guildId = "" } = useParams();
  const path = pathname.split(`/${guildId}/`)[1] ?? "";
  return NAVIGATION.flatMap((group) => group.links).find((link) => link.path === path);
}
