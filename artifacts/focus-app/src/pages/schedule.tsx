import { useState, useEffect, useRef } from "react";
import { useGetScheduleBlocks, useCreateScheduleBlock, useUpdateScheduleBlock, useDeleteScheduleBlock } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Trash2, Plus, Shield } from "lucide-react";
import { format, parse } from "date-fns";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const START_HOUR = 0;
const END_HOUR = 24;
const HOUR_HEIGHT = 36; // px per hour
const SCROLL_TO_HOUR = 7; // initial scroll position

const COLORS = ["#995FA3", "#56E39F", "#4285F4", "#EA4335", "#FBBC04", "#0F9D58", "#F4511E", "#8E24AA"];

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTop(mins: number): number {
  return ((mins - START_HOUR * 60) / 60) * HOUR_HEIGHT;
}

interface LaidOutBlock {
  block: any;
  startM: number;
  endM: number;
  col: number;
  cols: number;
}

// Assign overlapping blocks to side-by-side lanes (Google Calendar style)
function layoutDayBlocks(dayBlocks: any[]): LaidOutBlock[] {
  const sorted = [...dayBlocks]
    .map(b => ({ block: b, startM: timeToMinutes(b.startTime), endM: Math.max(timeToMinutes(b.endTime), timeToMinutes(b.startTime) + 15) }))
    .sort((a, b) => a.startM - b.startM || a.endM - b.endM || a.block.id - b.block.id);

  const result: LaidOutBlock[] = [];
  let cluster: { startM: number; endM: number; col: number; block: any }[] = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (!cluster.length) return;
    const cols = Math.max(...cluster.map(c => c.col)) + 1;
    for (const c of cluster) {
      result.push({ block: c.block, startM: c.startM, endM: c.endM, col: c.col, cols });
    }
    cluster = [];
  };

  const colEnds: number[] = [];
  for (const item of sorted) {
    if (item.startM >= clusterEnd) {
      flushCluster();
      colEnds.length = 0;
    }
    // find first free column
    let col = colEnds.findIndex(end => end <= item.startM);
    if (col === -1) col = colEnds.length;
    colEnds[col] = item.endM;
    cluster.push({ ...item, col });
    clusterEnd = Math.max(clusterEnd, item.endM);
  }
  flushCluster();
  return result;
}

export default function Schedule() {
  const queryClient = useQueryClient();
  const { data: blocks, isLoading } = useGetScheduleBlocks({ query: { queryKey: ["schedule-blocks"] } });

  const createBlock = useCreateScheduleBlock();
  const updateBlock = useUpdateScheduleBlock();
  const deleteBlock = useDeleteScheduleBlock();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const defaultForm = {
    title: "",
    startTime: "09:00",
    endTime: "10:00",
    daysOfWeek: [1, 2, 3, 4, 5],
    color: COLORS[0],
    focusModeEnabled: true,
  };
  const [form, setForm] = useState(defaultForm);

  // "Now" indicator
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Scroll the page to morning on mount
  useEffect(() => {
    const gridTop = scrollRef.current?.getBoundingClientRect().top ?? 0;
    window.scrollTo({ top: window.scrollY + gridTop + minutesToTop(SCROLL_TO_HOUR * 60) - 140 });
  }, []);

  const handleOpenNew = (dayIndex?: number, hour?: number) => {
    const start = hour !== undefined ? `${String(hour).padStart(2, "0")}:00` : "09:00";
    const end = hour !== undefined ? (hour >= 23 ? "23:59" : `${String(hour + 1).padStart(2, "0")}:00`) : "10:00";
    setForm({
      ...defaultForm,
      startTime: start,
      endTime: end,
      daysOfWeek: dayIndex !== undefined ? [dayIndex] : defaultForm.daysOfWeek,
    });
    setEditingId(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (block: any) => {
    setForm({
      title: block.title,
      startTime: block.startTime,
      endTime: block.endTime,
      daysOfWeek: block.daysOfWeek,
      color: block.color || COLORS[0],
      focusModeEnabled: block.focusModeEnabled,
    });
    setEditingId(block.id);
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || form.daysOfWeek.length === 0) return;
    if (timeToMinutes(form.endTime) <= timeToMinutes(form.startTime)) return;

    const onSuccess = () => {
      queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] });
      setIsDialogOpen(false);
    };
    if (editingId) {
      updateBlock.mutate({ id: editingId, data: form }, { onSuccess });
    } else {
      createBlock.mutate({ data: form }, { onSuccess });
    }
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteBlock.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] }),
    });
  };

  const formatTimeStr = (timeStr: string) => {
    try {
      return format(parse(timeStr, "HH:mm", new Date()), "h:mm a");
    } catch {
      return timeStr;
    }
  };

  const toggleDay = (dayIndex: number) => {
    setForm(prev => {
      const newDays = prev.daysOfWeek.includes(dayIndex)
        ? prev.daysOfWeek.filter(d => d !== dayIndex)
        : [...prev.daysOfWeek, dayIndex].sort();
      return { ...prev, daysOfWeek: newDays };
    });
  };

  const todayIndex = now.getDay();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
  const gridHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;

  const invalidTimes = timeToMinutes(form.endTime) <= timeToMinutes(form.startTime);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between pb-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Schedule</h1>
          <p className="text-muted-foreground mt-1">Structure your week with dedicated focus blocks.</p>
        </div>
        <Button onClick={() => handleOpenNew()} className="rounded-xl shadow-sm gap-2">
          <Plus className="h-4 w-4" /> Add Block
        </Button>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Block" : "New Time Block"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5 pt-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Deep Work" autoFocus />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} />
              </div>
            </div>
            {invalidTimes && (
              <p className="text-xs text-destructive">End time must be after start time.</p>
            )}

            <div className="space-y-3">
              <Label>Days</Label>
              <div className="flex gap-1 justify-between">
                {DAYS.map((day, idx) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={`h-10 w-10 rounded-full text-sm font-medium transition-all ${
                      form.daysOfWeek.includes(idx)
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {day.charAt(0)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex gap-2 flex-wrap">
                {COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, color: c })}
                    className={`h-7 w-7 rounded-full transition-transform ${form.color === c ? "ring-2 ring-offset-2 ring-foreground scale-110" : "hover:scale-110"}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border/50">
              <div className="space-y-0.5">
                <Label className="text-base">Focus Mode</Label>
                <p className="text-xs text-muted-foreground">Enforce restrictions during this block</p>
              </div>
              <Switch
                checked={form.focusModeEnabled}
                onCheckedChange={(c) => setForm({ ...form, focusModeEnabled: c })}
              />
            </div>

            <div className="pt-2 flex justify-between items-center">
              {editingId ? (
                <Button type="button" variant="ghost" className="text-destructive hover:text-destructive gap-1.5" onClick={(e) => { handleDelete(editingId, e as any); setIsDialogOpen(false); }}>
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!form.title || form.daysOfWeek.length === 0 || invalidTimes}>Save</Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Calendar */}
      <div className="rounded-2xl border border-border bg-card shadow-sm">
        {/* Day headers (stick to top while the page scrolls) */}
        <div className="grid sticky top-0 z-30 bg-card border-b border-border rounded-t-2xl" style={{ gridTemplateColumns: "56px repeat(7, 1fr)" }}>
          <div />
          {DAYS.map((day, idx) => (
            <div key={day} className="py-3 text-center border-l border-border/60">
              <span className={`text-xs font-semibold uppercase tracking-wide ${idx === todayIndex ? "text-primary" : "text-muted-foreground"}`}>
                {day}
              </span>
              {idx === todayIndex && (
                <div className="mx-auto mt-1 h-1 w-8 rounded-full bg-primary" />
              )}
            </div>
          ))}
        </div>

        {/* Time grid (scrolls with the page) */}
        <div ref={scrollRef}>
          <div className="grid relative" style={{ gridTemplateColumns: "56px repeat(7, 1fr)", height: gridHeight }}>
            {/* Hour labels */}
            <div className="relative">
              {hours.map(h => (
                <div key={h} className="absolute right-2 -translate-y-1/2 text-[10px] text-muted-foreground" style={{ top: minutesToTop(h * 60) }}>
                  {h === 0 ? "" : format(new Date(2000, 0, 1, h), "h a")}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {DAYS.map((day, dayIndex) => {
              const dayBlocks = blocks?.filter(b => b.daysOfWeek.includes(dayIndex)) || [];
              const isToday = dayIndex === todayIndex;
              return (
                <div key={day} className={`relative border-l border-border/60 ${isToday ? "bg-primary/[0.03]" : ""}`}>
                  {/* Hour lines + click targets */}
                  {hours.map(h => (
                    <div
                      key={h}
                      onClick={() => handleOpenNew(dayIndex, h)}
                      className="absolute left-0 right-0 border-t border-border/40 cursor-pointer hover:bg-muted/40 transition-colors"
                      style={{ top: minutesToTop(h * 60), height: HOUR_HEIGHT }}
                    />
                  ))}

                  {/* Blocks */}
                  {!isLoading && layoutDayBlocks(dayBlocks).map(({ block, startM, endM, col, cols }) => {
                    const top = minutesToTop(startM);
                    const height = Math.max(minutesToTop(endM) - top, 22);
                    const compact = height < 44;
                    const widthPct = 100 / cols;
                    return (
                      <div
                        key={block.id}
                        onClick={(e) => { e.stopPropagation(); handleOpenEdit(block); }}
                        className="absolute rounded-lg px-2 py-1 cursor-pointer overflow-hidden group shadow-sm hover:shadow-md hover:brightness-105 transition-all z-10 hover:z-20"
                        style={{
                          top,
                          height,
                          left: `calc(${col * widthPct}% + 4px)`,
                          width: `calc(${widthPct}% - ${cols > 1 ? 6 : 8}px)`,
                          backgroundColor: `${block.color || COLORS[0]}26`,
                          borderLeft: `3px solid ${block.color || COLORS[0]}`,
                        }}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-xs font-semibold leading-tight truncate" style={{ color: block.color || COLORS[0] }}>
                            {block.focusModeEnabled && <Shield className="inline h-3 w-3 mr-0.5 -mt-0.5" />}
                            {block.title}
                          </p>
                          <button
                            onClick={(e) => handleDelete(block.id, e)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive shrink-0"
                            aria-label="Delete block"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        {!compact && (
                          <p className="text-[10px] text-muted-foreground truncate">
                            {formatTimeStr(block.startTime)} – {formatTimeStr(block.endTime)}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {/* Now indicator */}
                  {isToday && (
                    <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: minutesToTop(nowMinutes) }}>
                      <div className="relative h-0.5 bg-red-500">
                        <div className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-red-500" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
