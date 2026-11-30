import { Play, Square } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { useSoundPlayer } from "../hooks/useSoundPlayer";

export function SoundPlayer({ name, url }: { name: string; url: string }) {
  const player = useSoundPlayer();

  return (
    <>
      <audio ref={player.audio} src={url} preload="none" onPlay={player.started} onPause={player.stopped} onEnded={player.stopped} />
      <Button tone={player.playing ? "primary" : "plain"} className="w-full" aria-label={`${player.playing ? "Stop" : "Play"} ${name}`} onClick={player.toggle}>
        {player.playing ? <><Square size={15} /> Stop</> : <><Play size={15} /> Play</>}
      </Button>
    </>
  );
}
