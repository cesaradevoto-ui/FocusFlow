import { useEffect, useRef } from "react";
import { useTimer } from "@/contexts/timer";
import { useMusic, THEME_DEFAULT_ID } from "@/contexts/music";
import { useGetTasks } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Play, Pause, Square, Music, Music2 } from "lucide-react";
import { motion } from "framer-motion";
import { useLocation } from "wouter";

type SessionType = "focus" | "short_break" | "long_break";

const SESSION_LABELS: Record<SessionType, string> = {
  focus: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
};

const MIN_FOCUS_MINUTES = 5;
const MAX_FOCUS_MINUTES = 120;

export default function Timer() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const initialTaskId = searchParams.get("taskId") ? parseInt(searchParams.get("taskId")!) : null;

  const {
    timerState,
    sessionType,
    timeLeft,
    durationMap,
    selectedTaskId,
    setSessionType,
    setDuration,
    setSelectedTaskId,
    startTimer,
    pauseTimer,
    stopTimer,
  } = useTimer();

  const { data: tasks } = useGetTasks(
    { completed: false },
    { query: { queryKey: ["tasks", "active"] } }
  );

  const {
    isPlaying: musicPlaying,
    isReady: musicReady,
    toggle: toggleMusic,
    availableTracks,
    activeTrackId,
    setActiveTrackId,
  } = useMusic();

  // Set linked task from URL once on mount
  useEffect(() => {
    if (initialTaskId && selectedTaskId !== initialTaskId) {
      setSelectedTaskId(initialTaskId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTaskId]);

  // Reset to 5 min when leaving the page, but only if the timer isn't running
  const timerStateRef = useRef(timerState);
  timerStateRef.current = timerState;
  const setDurationRef = useRef(setDuration);
  setDurationRef.current = setDuration;
  useEffect(() => {
    return () => {
      if (timerStateRef.current === "idle" || timerStateRef.current === "finished") {
        setDurationRef.current("focus", MIN_FOCUS_MINUTES * 60);
      }
    };
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const durationSeconds = durationMap[sessionType];
  const progress = durationSeconds > 0 ? 1 - timeLeft / durationSeconds : 0;

  const handleSetDuration = (value: number) => {
    const minutes = Math.max(MIN_FOCUS_MINUTES, Math.min(MAX_FOCUS_MINUTES, value));
    setDuration("focus", minutes * 60);
  };

  const isBreak = sessionType !== "focus";
  const sessionActive = timerState !== "idle" && timerState !== "finished";

  // Label for the active track in the picker
  const activeTrack = availableTracks.find((t) => t.id === activeTrackId) ?? availableTracks[0];

  return (
    <div className="max-w-xl mx-auto space-y-12 pb-20">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Focus Zone</h1>
        <p className="text-muted-foreground">Lock in. One session at a time.</p>
      </div>

      <div className="flex flex-col items-center">
        {/* Timer Column */}
        <div className="space-y-8 flex flex-col items-center w-full">
          <div className="bg-muted/50 p-1.5 rounded-xl flex gap-1 w-full max-w-sm">
            {(["focus", "short_break", "long_break"] as SessionType[]).map((type) => (
              <button
                key={type}
                onClick={() => setSessionType(type)}
                disabled={timerState !== "idle" && timerState !== "finished"}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  sessionType === type
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:hover:text-muted-foreground"
                }`}
              >
                {SESSION_LABELS[type]}
              </button>
            ))}
          </div>

          <div className="relative flex items-center justify-center">
            {timerState === "running" && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1.2, opacity: [0, 0.2, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-0 bg-primary rounded-full pointer-events-none"
              />
            )}

            <div className="w-64 h-64 md:w-80 md:h-80 rounded-full border-[10px] border-muted/50 flex items-center justify-center relative bg-card shadow-sm z-10">
              <svg className="absolute inset-0 w-full h-full transform -rotate-90 pointer-events-none">
                <circle
                  cx="50%"
                  cy="50%"
                  r="calc(50% - 5px)"
                  fill="transparent"
                  stroke="currentColor"
                  strokeWidth="10"
                  strokeDasharray={`${progress * 100} 100`}
                  pathLength="100"
                  className={`transition-all duration-1000 ease-linear ${sessionType === "focus" ? "text-primary" : "text-secondary"}`}
                />
              </svg>
              <div className="text-center z-10">
                <div className="text-6xl md:text-7xl font-light tracking-tighter tabular-nums mb-2">
                  {formatTime(timeLeft)}
                </div>
                <div className="text-sm font-medium text-muted-foreground uppercase tracking-widest">
                  {timerState === "finished" ? "Done" : timerState === "paused" ? "Paused" : sessionType.replace("_", " ")}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {timerState === "idle" || timerState === "finished" ? (
              <Button onClick={startTimer} size="lg" className="w-40 rounded-full h-14 text-lg gap-2 shadow-md">
                <Play className="h-5 w-5" /> Start
              </Button>
            ) : (
              <>
                <Button
                  onClick={timerState === "running" ? pauseTimer : startTimer}
                  size="lg"
                  className="w-40 rounded-full h-14 text-lg gap-2 shadow-md"
                >
                  {timerState === "running" ? (
                    <>
                      <Pause className="h-5 w-5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-5 w-5" /> Resume
                    </>
                  )}
                </Button>
                <Button
                  onClick={stopTimer}
                  variant="outline"
                  size="icon"
                  className="rounded-full h-14 w-14 shadow-sm border-border/50"
                >
                  <Square className="h-5 w-5" />
                </Button>
              </>
            )}
          </div>

          {/* Music controls — toggle + track picker */}
          {sessionActive && (
            <div className="flex items-center gap-2 w-full max-w-sm">
              <Button
                onClick={toggleMusic}
                variant={musicPlaying ? "default" : "outline"}
                size="icon"
                className="rounded-full h-10 w-10 shrink-0 shadow-sm"
                disabled={!musicReady}
                title={musicReady ? "Toggle ambient music" : "Music loading…"}
              >
                {musicPlaying ? <Music2 className="h-4 w-4" /> : <Music className="h-4 w-4" />}
              </Button>

              <Select
                value={activeTrackId}
                onValueChange={(id) => setActiveTrackId(id)}
              >
                <SelectTrigger
                  className="flex-1 h-10 rounded-full bg-card/50 text-sm border-border/50"
                  aria-label="Select ambient track"
                >
                  <SelectValue>
                    {activeTrack?.isThemeDefault
                      ? "Theme default"
                      : (activeTrack?.label ?? "Theme default")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {availableTracks.map((track) => (
                    <SelectItem key={track.id} value={track.id}>
                      {track.isThemeDefault ? "Theme default" : track.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {sessionType === "focus" && (timerState === "idle" || timerState === "finished") && (
            <div className="w-full max-w-sm space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Focus duration</span>
                  <span className="text-muted-foreground">{durationMap.focus / 60} minutes</span>
                </div>
                <Slider
                  value={[durationMap.focus / 60]}
                  onValueChange={(value) => handleSetDuration(value[0])}
                  min={MIN_FOCUS_MINUTES}
                  max={MAX_FOCUS_MINUTES}
                  step={5}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{MIN_FOCUS_MINUTES} min</span>
                  <span>{MAX_FOCUS_MINUTES} min</span>
                </div>
              </div>

              <Select
                value={selectedTaskId?.toString() || "none"}
                onValueChange={(v) => setSelectedTaskId(v === "none" ? null : parseInt(v))}
              >
                <SelectTrigger className="w-full bg-card/50">
                  <SelectValue placeholder="Link to a task (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No task</SelectItem>
                  {tasks?.map((t) => (
                    <SelectItem key={t.id} value={t.id.toString()}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
