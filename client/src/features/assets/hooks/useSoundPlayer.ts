import { useRef, useState } from "react";
import { toastStore } from "@/shared/utils/toast";

/** Play and stop for one sound; the native controls hide their play button when narrow. */
export function useSoundPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  return {
    audio,
    playing,
    started: () => setPlaying(true),
    stopped: () => setPlaying(false),
    toggle: () => {
      const element = audio.current;
      if (!element) return;
      if (playing) {
        element.pause();
        element.currentTime = 0;
        return;
      }
      element.play().catch(() => toastStore.show("This sound could not be played.", true));
    },
  };
}
