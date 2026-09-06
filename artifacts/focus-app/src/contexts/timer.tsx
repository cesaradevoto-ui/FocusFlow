import { createContext, useContext, useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import { useUser } from "@clerk/react";
import { useCreateSession, useUpdateSession } from "@workspace/api-client-react";
import { useCoins } from "@/contexts/coins";

type TimerState = "idle" | "running" | "paused" | "finished";
type SessionType = "focus" | "short_break" | "long_break";

interface PersistedTimer {
  timerState: TimerState;
  sessionType: SessionType;
  timeLeft: number;
  durationMap: Record<SessionType, number>;
  selectedTaskId: number | null;
  currentSessionId: number | null;
  endTime: number | null;
  updatedAt: number;
}

interface TimerContextValue {
  timerState: TimerState;
  sessionType: SessionType;
  timeLeft: number;
  durationMap: Record<SessionType, number>;
  selectedTaskId: number | null;
  currentSessionId: number | null;
  setSessionType: (type: SessionType) => void;
  setDuration: (type: SessionType, seconds: number) => void;
  setSelectedTaskId: (id: number | null) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  stopTimer: () => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

const STORAGE_KEY = "focusflow_timer";

const DEFAULT_DURATIONS: Record<SessionType, number> = {
  focus: 5 * 60,
  short_break: 5 * 60,
  long_break: 15 * 60,
};

function storageKey(userId: string) {
  return `${STORAGE_KEY}:${userId}`;
}

function isPersistedTimer(value: unknown): value is PersistedTimer {
  if (!value || typeof value !== "object") return false;
  const timer = value as Partial<PersistedTimer>;
  const validState = ["idle", "running", "paused", "finished"].includes(timer.timerState ?? "");
  const validType = ["focus", "short_break", "long_break"].includes(timer.sessionType ?? "");
  const durations = timer.durationMap;
  const validDurations =
    !!durations &&
    ["focus", "short_break", "long_break"].every(
      (type) => Number.isFinite(durations[type as SessionType]) && durations[type as SessionType] >= 0
    );
  return (
    validState &&
    validType &&
    typeof timer.timeLeft === "number" &&
    Number.isFinite(timer.timeLeft) &&
    timer.timeLeft >= 0 &&
    validDurations &&
    (timer.selectedTaskId === null || typeof timer.selectedTaskId === "number") &&
    (timer.currentSessionId === null || typeof timer.currentSessionId === "number") &&
    (timer.endTime === null || typeof timer.endTime === "number") &&
    typeof timer.updatedAt === "number"
  );
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const { isLoaded, user } = useUser();
  const userId = isLoaded ? user?.id ?? null : null;
  const [sessionType, setSessionTypeState] = useState<SessionType>("focus");
  const [durationMap, setDurationMap] = useState<Record<SessionType, number>>(DEFAULT_DURATIONS);
  const [timerState, setTimerState] = useState<TimerState>("idle");
  const [timeLeft, setTimeLeft] = useState(DEFAULT_DURATIONS.focus);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);

  const createSession = useCreateSession();
  const updateSession = useUpdateSession();
  const { refreshCoins } = useCoins();

  const intervalRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const currentSessionIdRef = useRef<number | null>(null);
  const userIdRef = useRef<string | null>(userId);
  const startTickerRef = useRef<(startingTimeLeft?: number, shouldPersist?: boolean) => void>(() => {});
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);

  useEffect(() => {
    currentSessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  const persist = useCallback((state: TimerState, time: number, endTime: number | null) => {
    if (!userId || hydratedUserId !== userId) return;
    const payload: PersistedTimer = {
      timerState: state,
      sessionType,
      timeLeft: time,
      durationMap,
      selectedTaskId,
      currentSessionId,
      endTime,
      updatedAt: Date.now(),
    };
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [sessionType, durationMap, selectedTaskId, currentSessionId, userId, hydratedUserId]);

  const clearTicker = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    lastTickRef.current = null;
  }, []);

  const finishTimer = useCallback(() => {
    clearTicker();
    setTimerState("finished");
    const sessionId = currentSessionIdRef.current;
    if (sessionId) {
      updateSession.mutate(
        {
          id: sessionId,
          data: { completed: true, completedAt: new Date().toISOString() },
        },
        {
          onSuccess: () => {
            refreshCoins();
          },
        }
      );
    }
    persist("finished", 0, null);
  }, [clearTicker, updateSession, persist, refreshCoins]);

  const startTicker = useCallback((startingTimeLeft?: number, shouldPersist = true) => {
    const initial = startingTimeLeft ?? timeLeft;
    const endTime = Date.now() + initial * 1000;

    if (shouldPersist) persist("running", initial, endTime);
    setTimerState("running");

    lastTickRef.current = Date.now();
    intervalRef.current = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - (lastTickRef.current || now)) / 1000);
      lastTickRef.current = now;

      setTimeLeft((prev) => {
        const next = Math.max(0, prev - delta);
        if (next === 0) {
          finishTimer();
        }
        return next;
      });
    }, 1000);
  }, [timeLeft, persist, finishTimer]);

  useEffect(() => {
    startTickerRef.current = startTicker;
  }, [startTicker]);

  // Rehydrate on each Clerk account change. Clear in-memory and interval state
  // first so one account can never continue another account's timer.
  useEffect(() => {
    clearTicker();
    setHydratedUserId(null);
    setSessionTypeState("focus");
    setDurationMap(DEFAULT_DURATIONS);
    setTimerState("idle");
    setTimeLeft(DEFAULT_DURATIONS.focus);
    setSelectedTaskId(null);
    setCurrentSessionId(null);
    currentSessionIdRef.current = null;

    if (!userId) return;

    try {
      const raw = localStorage.getItem(storageKey(userId));
      if (!raw) return;
      const persisted: unknown = JSON.parse(raw);
      if (!isPersistedTimer(persisted)) return;
      const now = Date.now();
      if (now - persisted.updatedAt > 24 * 60 * 60 * 1000) return;

      setSessionTypeState(persisted.sessionType);
      setDurationMap(persisted.durationMap);
      setSelectedTaskId(persisted.selectedTaskId);
      setCurrentSessionId(persisted.currentSessionId);
      currentSessionIdRef.current = persisted.currentSessionId;

      if (persisted.timerState === "running" && persisted.endTime) {
        const remaining = Math.max(0, Math.ceil((persisted.endTime - now) / 1000));
        setTimeLeft(remaining);
        if (remaining > 0) {
          startTickerRef.current(remaining, false);
        } else {
          setTimerState("finished");
          setTimeLeft(0);
        }
      } else {
        setTimerState(persisted.timerState);
        setTimeLeft(persisted.timeLeft);
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydratedUserId(userId);
    }
  }, [userId, clearTicker]);

  const startTimer = useCallback(() => {
    if (timerState === "idle" || timerState === "finished") {
      const initiatingUserId = userId;
      createSession.mutate(
        {
          data: {
            type: sessionType,
            durationMinutes: durationMap[sessionType] / 60,
            taskId: selectedTaskId,
          },
        },
        {
          onSuccess: (session) => {
            // Ignore a session created before Clerk changed accounts.
            if (userIdRef.current !== initiatingUserId) return;
            setCurrentSessionId(session.id);
            currentSessionIdRef.current = session.id;
            setTimeLeft(durationMap[sessionType]);
            startTicker(durationMap[sessionType]);
          },
        }
      );
    } else if (timerState === "paused") {
      startTicker();
    }
  }, [timerState, sessionType, durationMap, selectedTaskId, createSession, startTicker, userId]);

  const pauseTimer = useCallback(() => {
    clearTicker();
    setTimerState("paused");
    persist("paused", timeLeft, null);
  }, [clearTicker, timeLeft, persist]);

  const stopTimer = useCallback(() => {
    clearTicker();
    setTimerState("idle");
    setTimeLeft(durationMap[sessionType]);
    setCurrentSessionId(null);
    persist("idle", durationMap[sessionType], null);
  }, [clearTicker, sessionType, durationMap, persist]);

  const setSessionType = useCallback((type: SessionType) => {
    if (timerState === "idle" || timerState === "finished") {
      setSessionTypeState(type);
      setTimeLeft(durationMap[type]);
      const newState = timerState === "finished" ? "idle" : timerState;
      setTimerState(newState);
      persist(newState, durationMap[type], null);
    }
  }, [timerState, durationMap, persist]);

  const setDuration = useCallback((type: SessionType, seconds: number) => {
    setDurationMap((prev) => ({ ...prev, [type]: seconds }));
    if (sessionType === type && (timerState === "idle" || timerState === "finished")) {
      setTimeLeft(seconds);
      const newState = timerState === "finished" ? "idle" : timerState;
      setTimerState(newState);
      persist(newState, seconds, null);
    }
  }, [sessionType, timerState, persist]);

  // Persist non-running changes
  useEffect(() => {
    if (timerState !== "running") {
      persist(timerState, timeLeft, null);
    }
  }, [sessionType, durationMap, selectedTaskId, currentSessionId, timerState, timeLeft, persist]);

  // Clean up on unmount
  useEffect(() => {
    return () => clearTicker();
  }, [clearTicker]);

  return (
    <TimerContext.Provider
      value={{
        timerState,
        sessionType,
        timeLeft,
        durationMap,
        selectedTaskId,
        currentSessionId,
        setSessionType,
        setDuration,
        setSelectedTaskId,
        startTimer,
        pauseTimer,
        stopTimer,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimer must be used within TimerProvider");
  return ctx;
}
