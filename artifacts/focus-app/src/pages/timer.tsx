import { useState, useEffect, useRef, useCallback } from "react";
import { useCreateSession, useUpdateSession, useGetTasks, useGetRecentSessions } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Play, Pause, Square, RefreshCcw, Leaf, TreePine, Droplet, Sprout } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";

type TimerState = "idle" | "running" | "paused" | "finished";
type SessionType = "focus" | "short_break" | "long_break";

const DURATIONS = {
  focus: 25 * 60,
  short_break: 5 * 60,
  long_break: 15 * 60,
};

export default function Timer() {
  const [location, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const initialTaskId = searchParams.get("taskId") ? parseInt(searchParams.get("taskId")!) : null;

  const [sessionType, setSessionType] = useState<SessionType>("focus");
  const [timeLeft, setTimeLeft] = useState(DURATIONS.focus);
  const [timerState, setTimerState] = useState<TimerState>("idle");
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(initialTaskId);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);

  const timerRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);

  const createSession = useCreateSession();
  const updateSession = useUpdateSession();
  
  const { data: tasks } = useGetTasks({ completed: false }, { query: { queryKey: ["tasks", "active"] } });
  const { data: recentSessions } = useGetRecentSessions({ query: { queryKey: ["recent-sessions"] } });

  // Update time when type changes
  useEffect(() => {
    if (timerState === "idle") {
      setTimeLeft(DURATIONS[sessionType]);
    }
  }, [sessionType, timerState]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleStart = () => {
    if (timerState === "idle") {
      createSession.mutate(
        { data: { type: sessionType, durationMinutes: DURATIONS[sessionType] / 60, taskId: selectedTaskId } },
        {
          onSuccess: (session) => {
            setCurrentSessionId(session.id);
            startTicker();
          }
        }
      );
    } else if (timerState === "paused") {
      startTicker();
    }
  };

  const startTicker = () => {
    setTimerState("running");
    lastTickRef.current = Date.now();
    
    timerRef.current = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - (lastTickRef.current || now)) / 1000);
      lastTickRef.current = now;

      setTimeLeft(prev => {
        const next = Math.max(0, prev - delta);
        if (next === 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleFinish();
        }
        return next;
      });
    }, 1000);
  };

  const handlePause = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimerState("paused");
  };

  const handleStop = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimerState("idle");
    setTimeLeft(DURATIONS[sessionType]);
    setCurrentSessionId(null);
  };

  const handleFinish = useCallback(() => {
    setTimerState("finished");
    if (currentSessionId) {
      updateSession.mutate({ 
        id: currentSessionId, 
        data: { completed: true, completedAt: new Date().toISOString() } 
      });
    }
    // Automatically switch to break after focus, and vice versa
    if (sessionType === "focus") {
      setSessionType("short_break");
    } else {
      setSessionType("focus");
    }
  }, [currentSessionId, sessionType, updateSession]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const progress = 1 - timeLeft / DURATIONS[sessionType];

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
            {[
              { id: "focus", label: "Focus" },
              { id: "short_break", label: "Short Break" },
              { id: "long_break", label: "Long Break" },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => {
                  if (timerState === "idle") setSessionType(type.id as SessionType);
                }}
                disabled={timerState !== "idle"}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  sessionType === type.id 
                    ? "bg-background shadow-sm text-foreground" 
                    : "text-muted-foreground hover:text-foreground disabled:opacity-50 disabled:hover:text-muted-foreground"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>

          <div className="relative flex items-center justify-center">
            {/* Pulsing rings when active */}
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
              <Button onClick={handleStart} size="lg" className="w-40 rounded-full h-14 text-lg gap-2 shadow-md">
                <Play className="h-5 w-5" /> Start
              </Button>
            ) : (
              <>
                <Button onClick={timerState === "running" ? handlePause : handleStart} size="lg" className="w-40 rounded-full h-14 text-lg gap-2 shadow-md">
                  {timerState === "running" ? <><Pause className="h-5 w-5" /> Pause</> : <><Play className="h-5 w-5" /> Resume</>}
                </Button>
                <Button onClick={handleStop} variant="outline" size="icon" className="rounded-full h-14 w-14 shadow-sm border-border/50">
                  <Square className="h-5 w-5" />
                </Button>
              </>
            )}
          </div>

          {sessionType === "focus" && timerState === "idle" && (
            <div className="w-full max-w-sm">
              <Select value={selectedTaskId?.toString() || "none"} onValueChange={v => setSelectedTaskId(v === "none" ? null : parseInt(v))}>
                <SelectTrigger className="w-full bg-card/50">
                  <SelectValue placeholder="Link to a task (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No task</SelectItem>
                  {tasks?.map(t => (
                    <SelectItem key={t.id} value={t.id.toString()}>{t.title}</SelectItem>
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
