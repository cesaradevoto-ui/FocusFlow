import { useState, useRef, useCallback, useEffect } from "react";

const DEFAULT_VOLUME = 0.4;
const VOLUME_STORAGE_KEY = "focusflow-music-volume";

function storageKey(userId: string) {
  return `${VOLUME_STORAGE_KEY}:${userId}`;
}

function readStoredVolume(userId: string | null): number {
  if (!userId) return DEFAULT_VOLUME;
  try {
    const stored = localStorage.getItem(storageKey(userId));
    if (stored !== null) {
      const parsed = Number(stored);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
    }
  } catch {
    /* localStorage unavailable */
  }
  return DEFAULT_VOLUME;
}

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
export function useAmbientMusic(filename: string, userId: string | null) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);

  // Keep stable refs so effect callbacks can read current values without stale closure
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);
  const volumeRef = useRef(DEFAULT_VOLUME);

  isPlayingRef.current = isPlaying;
  volumeRef.current = volume;

  // Reset to a safe default while Clerk is loading, then restore the newly
  // selected account's preference whenever the active user changes.
  useEffect(() => {
    setVolumeState(readStoredVolume(userId));
  }, [userId]);

  // Recreate audio element whenever filename changes
  useEffect(() => {
    const wasPlaying = isPlayingRef.current;
    const url = buildTrackUrl(filename);

    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = volumeRef.current;
    audio.preload = "auto";

    // Mark not ready until the browser has enough data to start playback.
    setIsReady(false);

    const handleReady = () => {
      setIsReady(true);
      if (wasPlaying) {
        audio.play().then(() => setIsPlaying(true)).catch(() => {
          // Browser blocked autoplay; user will see music as "off"
          setIsPlaying(false);
        });
      }
    };
    const handleError = () => {
      // File not found / not loaded — fall through gracefully; caller handles fallback
      setIsReady(false);
    };

    // canplaythrough is not guaranteed for every browser/network combination.
    // canplay and loadeddata are sufficient for starting a user-initiated play.
    audio.addEventListener("loadeddata", handleReady);
    audio.addEventListener("canplay", handleReady);
    audio.addEventListener("canplaythrough", handleReady);
    audio.addEventListener("error", handleError);

    // Pause the previous track before replacing the ref
    if (audioRef.current) {
      audioRef.current.pause();
    }
    audioRef.current = audio;
    audio.load();

    return () => {
      audio.pause();
      audio.removeEventListener("loadeddata", handleReady);
      audio.removeEventListener("canplay", handleReady);
      audio.removeEventListener("canplaythrough", handleReady);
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
    try {
      if (userId) localStorage.setItem(storageKey(userId), String(clamped));
    } catch {
      /* localStorage unavailable */
    }
  }, [userId]);

  return { isPlaying, isReady, toggle, pause, volume, setVolume };
}
