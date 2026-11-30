import { Link } from "react-router";
import { useServer } from "@/shared/hooks/useServer";

/** The step setup cannot do itself: adding Wick takes a person's approval. */
export function WickLink() {
  const { botId, guildId, overview } = useServer();

  return (
    <p className="pb-2.5 text-[13px] text-muted">
      {overview.data?.partners.wick ? "Wick is in this server. " : "Adding Wick needs your approval in Discord, so setup cannot do it. "}
      <Link className="font-medium text-accent" to={`/bots/${botId}/${guildId}/bots`}>{overview.data?.partners.wick ? "Check Wick's setup" : "Add Wick"}</Link>
    </p>
  );
}
