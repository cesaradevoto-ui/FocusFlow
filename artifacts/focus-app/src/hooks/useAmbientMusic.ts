import { useState, useRef, useCallback, useEffect } from "react";

const TRACK_PATH = `${import.meta.env.BASE_URL}focus_ambient_loop.mp3`.replace(/\/{2,}/g, "/");
const DEFAULT_VOLUME = 0.4;

export function useAmbientMusic() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(TRACK_PATH);
    audio.loop = true;
    audio.volume = DEFAULT_VOLUME;
    audio.preload = "auto";

    const handleCanPlay = () => setIsReady(true);
    const handleEnded = () => setIsPlaying(false);
    const handleError = () => setIsReady(false);

    audio.addEventListener("canplaythrough", handleCanPlay);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.removeEventListener("canplaythrough", handleCanPlay);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audioRef.current = null;
    };
  }, []);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        // Browsers block autoplay until user interacts; user can click again
        setIsPlaying(false);
      }
    }
  }, [isPlaying]);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
  }, []);

  return { isPlaying, isReady, toggle, pause };
}
