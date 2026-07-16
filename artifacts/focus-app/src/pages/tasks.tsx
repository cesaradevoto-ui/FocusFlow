import { useState, useMemo, useEffect, useRef } from "react";
import { useGetTasks, useCreateTask, useUpdateTask, useDeleteTask, useToggleTaskComplete } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Plus, MoreVertical, Trash2, Edit2, AlertCircle, CheckSquare } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const HIDE_DELAY_MS = 5000;

export default function Tasks() {
  const [filter, setFilter] = useState<"all" | "active" | "completed">("active");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTask, setNewTask] = useState({ title: "", description: "", priority: "medium", dueDate: undefined as Date | undefined });
  const [justCompletedIds, setJustCompletedIds] = useState<Set<number>>(new Set());
  const hideTimersRef = useRef<Record<number, number>>({});

  const queryClient = useQueryClient();
  const { data: tasks, isLoading } = useGetTasks({ completed: filter === "completed" ? true : filter === "active" ? false : undefined }, { query: { queryKey: ["tasks", filter] } });

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const toggleTask = useToggleTaskComplete();

  const clearHideTimer = (id: number) => {
    if (hideTimersRef.current[id]) {
      window.clearTimeout(hideTimersRef.current[id]);
      delete hideTimersRef.current[id];
    }
  };

  const invalidateTaskQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["today-tasks"] });
    queryClient.invalidateQueries({ queryKey: ["today-stats"] });
  };

  const scheduleHide = (id: number) => {
    clearHideTimer(id);
    hideTimersRef.current[id] = window.setTimeout(() => {
      invalidateTaskQueries();
      setJustCompletedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      delete hideTimersRef.current[id];
    }, HIDE_DELAY_MS);
  };

  const handleToggle = (id: number, completed: boolean) => {
    const nextCompleted = !completed;
    toggleTask.mutate(
      { id, data: { completed: nextCompleted } },
      {
        onSuccess: () => {
          if (nextCompleted) {
            setJustCompletedIds((prev) => new Set(prev).add(id));
            scheduleHide(id);
          } else {
            clearHideTimer(id);
            setJustCompletedIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
            invalidateTaskQueries();
          }
        }
      }
    );
  };

  const handleDelete = (id: number) => {
    clearHideTimer(id);
    deleteTask.mutate(
      { id },
      { onSuccess: () => invalidateTaskQueries() }
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    createTask.mutate(
      {
        data: {
          title: newTask.title,
          description: newTask.description || undefined,
          priority: newTask.priority as "low" | "medium" | "high",
          dueDate: newTask.dueDate ? newTask.dueDate.toISOString() : undefined
        }
      },
      {
        onSuccess: () => {
          invalidateTaskQueries();
          setIsCreateOpen(false);
          setNewTask({ title: "", description: "", priority: "medium", dueDate: undefined });
        }
      }
    );
  };

  // Clean up pending timers on unmount
  useEffect(() => {
    return () => {
      Object.values(hideTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const displayTasks = useMemo(() => {
    return (tasks || []).map((task) => ({
      ...task,
      completed: task.completed || justCompletedIds.has(task.id),
    }));
  }, [tasks, justCompletedIds]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground mt-1">Clear your mind. Put it on the list.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl shadow-sm gap-2">
              <Plus className="h-4 w-4" /> Add Task
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>New Task</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Title</label>
                <Input
                  value={newTask.title}
                  onChange={e => setNewTask({...newTask, title: e.target.value})}
                  placeholder="What needs doing?"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Description <span className="text-muted-foreground font-normal">(optional)</span></label>
                <Input
                  value={newTask.description}
                  onChange={e => setNewTask({...newTask, description: e.target.value})}
                  placeholder="Any extra details..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Priority</label>
                  <Select value={newTask.priority} onValueChange={(v) => setNewTask({...newTask, priority: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Due Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {newTask.dueDate ? format(newTask.dueDate, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={newTask.dueDate}
                        onSelect={(date) => setNewTask({...newTask, dueDate: date})}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={!newTask.title.trim() || createTask.isPending}>
                  {createTask.isPending ? "Adding..." : "Add Task"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2 p-1 bg-muted/50 rounded-lg w-fit">
        <button
          onClick={() => setFilter("all")}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === "all" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          All
        </button>
        <button
          onClick={() => setFilter("active")}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === "active" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          Active
        </button>
        <button
          onClick={() => setFilter("completed")}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === "completed" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
        >
          Completed
        </button>
      </div>

      <div className="space-y-3 mt-6">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => (
            <div key={i} className="h-20 bg-muted/30 rounded-xl animate-pulse" />
          ))
        ) : displayTasks && displayTasks.length > 0 ? (
          <AnimatePresence mode="popLayout">
            {displayTasks.map(task => (
              <motion.div
                layout
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.25 } }}
                key={task.id}
                className={`p-4 rounded-xl border transition-all duration-300 ${
                  task.completed
                    ? "bg-muted/30 border-transparent opacity-60 grayscale-[0.5]"
                    : "bg-card border-border/50 shadow-sm hover:shadow-md"
                }`}
              >
                <div className="flex items-start gap-4">
                  <Checkbox
                    checked={task.completed}
                    onCheckedChange={() => handleToggle(task.id, task.completed)}
                    className="mt-1 h-5 w-5 border-muted-foreground/30 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium text-foreground transition-all duration-300 ${task.completed ? "line-through text-muted-foreground" : ""}`}>
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
                    )}
                    <div className="flex items-center gap-3 mt-3 text-xs">
                      {task.priority !== "medium" && (
                        <span className={`flex items-center gap-1 font-medium ${
                          task.priority === "high" ? "text-destructive" : "text-muted-foreground"
                        }`}>
                          <AlertCircle className="h-3 w-3" />
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} Priority
                        </span>
                      )}
                      {task.dueDate && (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <CalendarIcon className="h-3 w-3" />
                          {format(new Date(task.dueDate), "MMM d")}
                        </span>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleDelete(task.id)} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <div className="text-center py-20 px-4 border-2 border-dashed border-border/50 rounded-2xl text-muted-foreground">
            <CheckSquare className="mx-auto h-10 w-10 mb-4 opacity-20" />
            <p className="font-medium text-foreground">No tasks found</p>
            <p className="text-sm mt-1 mb-4">Your list is clear and peaceful.</p>
            <Button variant="outline" onClick={() => setIsCreateOpen(true)}>Add a task</Button>
          </div>
        )}
      </div>
    </div>
  );
}
