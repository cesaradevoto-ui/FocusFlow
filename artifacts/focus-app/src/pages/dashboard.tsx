import { useGetTodayStats, useGetTodayTasks, useGetRecentSessions, getGetTasksQueryKey, useToggleTaskComplete } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Target, CheckCircle2, Timer, Flame, ArrowRight, Play, Music, Music2 } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMusic } from "@/contexts/music";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetTodayStats({ query: { queryKey: ["today-stats"] } });
  const { data: tasks, isLoading: tasksLoading } = useGetTodayTasks({ query: { queryKey: ["today-tasks"] } });
  const { data: sessions, isLoading: sessionsLoading } = useGetRecentSessions({ query: { queryKey: ["recent-sessions"] } });
  
  const toggleTask = useToggleTaskComplete();
  const queryClient = useQueryClient();
  const {
    isPlaying: musicPlaying,
    isReady: musicReady,
    toggle: toggleMusic,
    availableTracks,
    activeTrackId,
    setActiveTrackId,
  } = useMusic();

  const activeTrack = availableTracks.find((track) => track.id === activeTrackId) ?? availableTracks[0];

  const handleToggle = (id: number, completed: boolean) => {
    toggleTask.mutate(
      { id, data: { completed: !completed } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["today-tasks"] });
          queryClient.invalidateQueries({ queryKey: ["today-stats"] });
        }
      }
    );
  };

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0 }
  };

  const incompleteTasks = tasks?.filter(t => !t.completed).slice(0, 3) || [];

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
      <motion.div variants={item}>
        <h1 className="text-3xl font-semibold tracking-tight mb-2">Good morning.</h1>
        <p className="text-muted-foreground">Ready for a calm, focused day?</p>
      </motion.div>

      <motion.div variants={item} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border/50 shadow-sm bg-card/50 backdrop-blur-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 text-primary rounded-xl">
                <Target className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Focus Time</p>
                <h3 className="text-2xl font-semibold">{statsLoading ? "-" : stats?.focusMinutes || 0}m</h3>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-border/50 shadow-sm bg-card/50 backdrop-blur-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-500/10 text-emerald-600 rounded-xl">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Tasks Done</p>
                <h3 className="text-2xl font-semibold">
                  {statsLoading ? "-" : `${stats?.tasksCompleted || 0}/${stats?.tasksTotal || 0}`}
                </h3>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm bg-card/50 backdrop-blur-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-secondary/20 text-secondary-foreground rounded-xl">
                <Timer className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Sessions</p>
                <h3 className="text-2xl font-semibold">{statsLoading ? "-" : stats?.sessionsCompleted || 0}</h3>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm bg-card/50 backdrop-blur-sm">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-orange-500/10 text-orange-600 rounded-xl">
                <Flame className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Current Streak</p>
                <h3 className="text-2xl font-semibold">{statsLoading ? "-" : stats?.currentStreak || 0} days</h3>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <motion.div variants={item} className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-medium tracking-tight">Up Next</h2>
            <Link href="/tasks" className="text-sm text-primary hover:underline flex items-center gap-1">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          
          <div className="space-y-3">
            {tasksLoading ? (
              <div className="space-y-3">
                {[1,2,3].map(i => (
                  <div key={i} className="h-16 bg-muted/30 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : incompleteTasks.length > 0 ? (
              incompleteTasks.map(task => (
                <Card key={task.id} className="border-border/50 shadow-sm">
                  <CardContent className="p-4 flex items-center gap-4">
                    <Checkbox 
                      checked={task.completed} 
                      onCheckedChange={() => handleToggle(task.id, task.completed)}
                      className="h-5 w-5 border-muted-foreground/30 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">{task.title}</p>
                      {task.description && <p className="text-sm text-muted-foreground truncate">{task.description}</p>}
                    </div>
                    <Link href={`/timer?taskId=${task.id}`} className="flex-shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary">
                        <Play className="h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="border-dashed bg-transparent shadow-none">
                <CardContent className="p-8 text-center text-muted-foreground">
                  <p>All caught up for today.</p>
                </CardContent>
              </Card>
            )}
          </div>
        </motion.div>

        <motion.div variants={item} className="space-y-6">
          <Card className="bg-primary/5 border-primary/20 shadow-sm relative overflow-hidden">
            <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none transform translate-x-1/4 translate-y-1/4">
              <Target className="w-64 h-64" />
            </div>
            <CardContent className="p-8 relative z-10 text-center space-y-6">
              <div className="mx-auto w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center text-primary mb-2">
                <Timer className="h-8 w-8" />
              </div>
              <div>
                <h3 className="text-2xl font-semibold mb-2">Ready to focus?</h3>
                <p className="text-muted-foreground max-w-xs mx-auto">Start a timer and get into the zone. One session at a time.</p>
              </div>
              <Link href="/timer" className="inline-block">
                <Button size="lg" className="w-full sm:w-auto px-8 py-6 text-lg rounded-xl font-medium shadow-md hover:shadow-lg transition-all">
                  Start Timer
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-5 flex items-center gap-3">
              <Button
                onClick={toggleMusic}
                variant={musicPlaying ? "default" : "outline"}
                size="icon"
                className="rounded-full h-10 w-10 shrink-0 shadow-sm"
                disabled={!musicReady}
                title={musicReady ? "Toggle ambient music" : "Music loading…"}
                aria-label={musicPlaying ? "Pause ambient music" : "Play ambient music"}
              >
                {musicPlaying ? <Music2 className="h-4 w-4" /> : <Music className="h-4 w-4" />}
              </Button>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Ambient music</p>
                <p className="text-xs text-muted-foreground">
                  {musicPlaying ? "Playing while you plan your day" : "Set the mood for your next session"}
                </p>
              </div>
              <Select value={activeTrackId} onValueChange={setActiveTrackId}>
                <SelectTrigger className="w-[140px] h-9 rounded-full bg-card/50 text-xs border-border/50" aria-label="Select ambient track">
                  <SelectValue>{activeTrack?.isThemeDefault ? "Theme default" : activeTrack?.label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {availableTracks.map((track) => (
                    <SelectItem key={track.id} value={track.id}>
                      {track.isThemeDefault ? "Theme default" : track.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <div>
            <h2 className="text-xl font-medium tracking-tight mb-4">Recent Sessions</h2>
            <div className="space-y-3">
              {sessionsLoading ? (
                 <div className="h-16 bg-muted/30 rounded-xl animate-pulse" />
              ) : sessions && sessions.length > 0 ? (
                sessions.slice(0, 3).map(session => (
                  <div key={session.id} className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-card/50">
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${session.type === 'focus' ? 'bg-primary' : 'bg-secondary'}`} />
                      <div>
                        <p className="text-sm font-medium">
                          {session.type === 'focus' ? 'Focus Session' : session.type === 'short_break' ? 'Short Break' : 'Long Break'}
                        </p>
                        {session.taskTitle && <p className="text-xs text-muted-foreground truncate max-w-[200px]">{session.taskTitle}</p>}
                      </div>
                    </div>
                    <span className="text-sm font-medium">{session.durationMinutes}m</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No sessions today yet.</p>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
