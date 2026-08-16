import { useState, useRef, useCallback, useEffect } from "react";

const DEFAULT_VOLUME = 0.4;

function buildTrackUrl(filename: string): string {
  return `${import.meta.env.BASE_URL}${filename}`.replace(/\/{2,}/g, "/");
}

/**
 * Plays a looping audio track by filename (relative to public/).
 * Re-creates the Audio element when `filename` changes, inheriting the current
 * volume and resuming playback if the track was already playing.
 *
 * To swap in real audio: drop files into public/ and update the filename passed here.
 */
export function useAmbientMusic(filename: string) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);

  // Keep stable refs so effect callbacks can read current values without stale closure
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);
  const volumeRef = useRef(DEFAULT_VOLUME);

  isPlayingRef.current = isPlaying;
  volumeRef.current = volume;

  // Recreate audio element whenever filename changes
  useEffect(() => {
    const wasPlaying = isPlayingRef.current;
    const url = buildTrackUrl(filename);

    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = volumeRef.current;
    audio.preload = "auto";

    // Mark not ready until canplaythrough fires
    setIsReady(false);

    const handleCanPlay = () => {
      setIsReady(true);
      if (wasPlaying) {
        audio.play().catch(() => {
          // Browser blocked autoplay; user will see music as "off"
          setIsPlaying(false);
        });
      }
    };
    const handleError = () => {
      // File not found / not loaded — fall through gracefully; caller handles fallback
      setIsReady(false);
    };

    audio.addEventListener("canplaythrough", handleCanPlay);
    audio.addEventListener("error", handleError);

    // Pause the previous track before replacing the ref
    if (audioRef.current) {
      audioRef.current.pause();
    }
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.removeEventListener("canplaythrough", handleCanPlay);
      audio.removeEventListener("error", handleError);
    };
  }, [filename]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync volume changes to the audio element without recreating it
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlayingRef.current) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
  }, []);

  return { isPlaying, isReady, toggle, pause, volume, setVolume };
}
