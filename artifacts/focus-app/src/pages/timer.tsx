import { useEffect } from "react";
import { useTimer } from "@/contexts/timer";
import { useGetTasks } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Play, Pause, Square, Leaf, TreePine, Droplet, Sprout, Music, Music2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { useAmbientMusic } from "@/hooks/useAmbientMusic";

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
  const { isPlaying: musicPlaying, isReady: musicReady, toggle: toggleMusic } = useAmbientMusic();

  // Set linked task from URL once on mount
  useEffect(() => {
    if (initialTaskId && selectedTaskId !== initialTaskId) {
      setSelectedTaskId(initialTaskId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTaskId]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const durationSeconds = durationMap[sessionType];
  const progress = durationSeconds > 0 ? 1 - timeLeft / durationSeconds : 0;
  const currentMinutes = Math.round(timeLeft / 60);

  const handleSetDuration = (value: number) => {
    const minutes = Math.max(MIN_FOCUS_MINUTES, Math.min(MAX_FOCUS_MINUTES, value));
    setDuration("focus", minutes * 60);
  };

  const isBreak = sessionType !== "focus";

  return (
    <div className="max-w-3xl mx-auto space-y-12 pb-20">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Focus Zone</h1>
        <p className="text-muted-foreground">Grow your forest, one session at a time.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        {/* Timer Column */}
        <div className="space-y-8 flex flex-col items-center">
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

          {timerState !== "idle" && timerState !== "finished" && (
            <Button
              onClick={toggleMusic}
              variant={musicPlaying ? "default" : "outline"}
              size="lg"
              className="rounded-full h-12 px-6 gap-2 shadow-sm"
              disabled={!musicReady}
              title={musicReady ? "Toggle soft relaxing music" : "Music loading..."}
            >
              {musicPlaying ? <Music2 className="h-5 w-5" /> : <Music className="h-5 w-5" />}
              {musicPlaying ? "Music on" : "Soft music"}
            </Button>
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

        {/* Tree/Plant Animation Column */}
        <div className="h-full min-h-[400px] flex flex-col justify-end items-center relative rounded-3xl bg-gradient-to-b from-card/30 to-primary/5 p-8 border border-primary/10 overflow-hidden">
          <div className="absolute top-8 left-8 right-8 text-center text-sm text-muted-foreground font-medium">
            {sessionType === "focus" ? "Your plant is growing" : "Resting state"}
          </div>

          <AnimatePresence mode="wait">
            {sessionType === "focus" ? (
              <motion.div
                key="growing-tree"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="relative flex flex-col items-center justify-end h-64"
              >
                {/* Seedling (start) */}
                <motion.div
                  animate={{ opacity: progress < 0.3 ? 1 : 0 }}
                  className="absolute bottom-0 text-primary/80"
                >
                  <Sprout className="h-24 w-24" strokeWidth={1.5} />
                </motion.div>

                {/* Small Plant (mid) */}
                <motion.div
                  animate={{ opacity: progress >= 0.3 && progress < 0.7 ? 1 : 0 }}
                  className="absolute bottom-0 text-primary"
                >
                  <Leaf className="h-40 w-40" strokeWidth={1.5} />
                </motion.div>

                {/* Tree (end) */}
                <motion.div
                  animate={{ opacity: progress >= 0.7 ? 1 : 0 }}
                  className="absolute bottom-0 text-primary"
                >
                  <TreePine className="h-56 w-56" strokeWidth={1.5} />
                </motion.div>

                {/* Ground */}
                <div className="w-48 h-4 bg-primary/20 rounded-full mt-2" />
              </motion.div>
            ) : (
              <motion.div
                key="break-rest"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="relative flex flex-col items-center justify-end h-64"
              >
                <div className="text-secondary opacity-60">
                  <Droplet className="h-24 w-24" strokeWidth={1.5} />
                </div>
                <div className="w-32 h-3 bg-secondary/20 rounded-full mt-4" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
