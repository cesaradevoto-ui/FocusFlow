import { useState, useEffect, useRef } from "react";
import { UserProfile, useUser } from "@clerk/react";
import { useGetScheduleBlocks, useCreateScheduleBlock, useUpdateScheduleBlock, useDeleteScheduleBlock, useGetGoogleCalendarEvents, getGetGoogleCalendarEventsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Trash2, Plus, Shield, Clock, ChevronLeft, ChevronRight, CalendarPlus, RefreshCw, CalendarDays } from "lucide-react";
import {
  format, parse, addDays, addWeeks, subWeeks, addMonths, subMonths,
  addYears, subYears, startOfWeek, startOfMonth, endOfMonth,
  eachDayOfInterval, isSameMonth, isSameDay, isToday as dateFnsIsToday,
  startOfDay, endOfDay, startOfYear, endOfYear,
} from "date-fns";

// ─── Time picker ─────────────────────────────────────────────────────────────

const TIME_OPTIONS: { value: string; label: string }[] = [];
for (let h = 0; h < 24; h++) {
  for (const m of [0, 15, 30, 45]) {
    const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const label = format(parse(value, "HH:mm", new Date()), "h:mm a");
    TIME_OPTIONS.push({ value, label });
  }
}

function TimePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selectedRef = useRef<HTMLLIElement>(null);

  const displayLabel = (() => {
    try { return format(parse(value, "HH:mm", new Date()), "h:mm a"); } catch { return value; }
  })();

  useEffect(() => {
    if (open && selectedRef.current && listRef.current) {
      const li = selectedRef.current;
      const ul = listRef.current;
      ul.scrollTop = li.offsetTop - ul.clientHeight / 2 + li.clientHeight / 2;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-md border border-input bg-background text-sm hover:bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="flex-1 text-left">{displayLabel}</span>
      </button>
      {open && (
        <ul ref={listRef} className="absolute z-50 mt-1 w-full max-h-56 overflow-y-auto rounded-md border border-border bg-popover shadow-lg py-1">
          {TIME_OPTIONS.map(opt => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} ref={selected ? selectedRef : undefined}
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={`px-3 py-1.5 text-sm cursor-pointer transition-colors ${selected ? "bg-primary text-primary-foreground font-medium" : "hover:bg-accent text-foreground"}`}
              >{opt.label}</li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ─── Constants & helpers ──────────────────────────────────────────────────────

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const START_HOUR = 0;
const END_HOUR = 24;
const HOUR_HEIGHT = 36;
const SCROLL_TO_HOUR = 7;
const COLORS = ["#995FA3", "#56E39F", "#4285F4", "#EA4335", "#FBBC04", "#0F9D58", "#F4511E", "#8E24AA"];

type CalendarView = "day" | "week" | "month" | "year";

function timeToMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function minutesToTop(mins: number) {
  return ((mins - START_HOUR * 60) / 60) * HOUR_HEIGHT;
}
function formatTimeStr(timeStr: string) {
  try { return format(parse(timeStr, "HH:mm", new Date()), "h:mm a"); } catch { return timeStr; }
}
function parseEventBoundary(value: string, allDay: boolean) {
  return new Date(allDay && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
}
function eventOverlapsDate(event: { start: string; end: string; allDay: boolean }, date: Date) {
  const start = parseEventBoundary(event.start, event.allDay);
  const end = parseEventBoundary(event.end, event.allDay);
  return start < endOfDay(date) && end > startOfDay(date);
}

interface LaidOutBlock { block: any; startM: number; endM: number; col: number; cols: number; }

function layoutDayBlocks(dayBlocks: any[]): LaidOutBlock[] {
  const sorted = [...dayBlocks]
    .map(b => ({ block: b, startM: timeToMinutes(b.startTime), endM: Math.max(timeToMinutes(b.endTime), timeToMinutes(b.startTime) + 15) }))
    .sort((a, b) => a.startM - b.startM || a.endM - b.endM || String(a.block.id).localeCompare(String(b.block.id)));
  const result: LaidOutBlock[] = [];
  let cluster: { startM: number; endM: number; col: number; block: any }[] = [];
  let clusterEnd = -1;
  const flushCluster = () => {
    if (!cluster.length) return;
    const cols = Math.max(...cluster.map(c => c.col)) + 1;
    for (const c of cluster) result.push({ block: c.block, startM: c.startM, endM: c.endM, col: c.col, cols });
    cluster = [];
  };
  const colEnds: number[] = [];
  for (const item of sorted) {
    if (item.startM >= clusterEnd) { flushCluster(); colEnds.length = 0; }
    let col = colEnds.findIndex(end => end <= item.startM);
    if (col === -1) col = colEnds.length;
    colEnds[col] = item.endM;
    cluster.push({ ...item, col });
    clusterEnd = Math.max(clusterEnd, item.endM);
  }
  flushCluster();
  return result;
}

// ─── Time grid (shared by Day + Week views) ───────────────────────────────────

function TimeGrid({
  columns, blocks, googleEvents, isLoading, nowMinutes, todayDayOfWeek,
  onClickSlot, onEditBlock, onDeleteBlock,
}: {
  columns: { date: Date; dayIndex: number; label: string }[];
  blocks: any[] | undefined;
  googleEvents: any[] | undefined;
  isLoading: boolean;
  nowMinutes: number;
  todayDayOfWeek: number;
  onClickSlot: (dayIndex: number, hour: number) => void;
  onEditBlock: (block: any) => void;
  onDeleteBlock: (id: number, e: React.MouseEvent) => void;
}) {
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
  const gridHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
  const colCount = columns.length;

  return (
    <div className="grid relative" style={{ gridTemplateColumns: `56px repeat(${colCount}, 1fr)`, height: gridHeight }}>
      {/* Hour labels */}
      <div className="relative">
        {hours.map(h => (
          <div key={h} className="absolute right-2 -translate-y-1/2 text-[10px] text-muted-foreground" style={{ top: minutesToTop(h * 60) }}>
            {h === 0 ? "" : format(new Date(2000, 0, 1, h), "h a")}
          </div>
        ))}
      </div>

      {columns.map(({ date, dayIndex }) => {
        const dayBlocks = blocks?.filter(b => b.daysOfWeek.includes(dayIndex)) || [];
        const dayGoogleEvents = googleEvents?.filter(event => eventOverlapsDate(event, date)) || [];
        const laidOutGoogleEvents = layoutDayBlocks(dayGoogleEvents.map(event => {
          const eventStart = parseEventBoundary(event.start, event.allDay);
          const eventEnd = parseEventBoundary(event.end, event.allDay);
          const startM = event.allDay || eventStart < startOfDay(date) ? 0 : eventStart.getHours() * 60 + eventStart.getMinutes();
          const endM = event.allDay || eventEnd > endOfDay(date) ? 24 * 60 : eventEnd.getHours() * 60 + eventEnd.getMinutes();
          return {
            ...event,
            startTime: `${String(Math.floor(startM / 60)).padStart(2, "0")}:${String(startM % 60).padStart(2, "0")}`,
            endTime: endM === 24 * 60 ? "24:00" : `${String(Math.floor(endM / 60)).padStart(2, "0")}:${String(endM % 60).padStart(2, "0")}`,
          };
        }));
        const isToday = dateFnsIsToday(date);
        return (
          <div key={dayIndex} className={`relative border-l border-border/60 ${isToday ? "bg-primary/[0.03]" : ""}`}>
            {hours.map(h => (
              <div key={h} onClick={() => onClickSlot(dayIndex, h)}
                className="absolute left-0 right-0 border-t border-border/40 cursor-pointer hover:bg-muted/40 transition-colors"
                style={{ top: minutesToTop(h * 60), height: HOUR_HEIGHT }}
              />
            ))}
            {!isLoading && layoutDayBlocks(dayBlocks).map(({ block, startM, endM, col, cols }) => {
              const top = minutesToTop(startM);
              const height = Math.max(minutesToTop(endM) - top, 22);
              const compact = height < 44;
              const widthPct = 100 / cols;
              return (
                <div key={block.id}
                  onClick={(e) => { e.stopPropagation(); onEditBlock(block); }}
                  className="absolute rounded-lg px-2 py-1 cursor-pointer overflow-hidden group shadow-sm hover:shadow-md hover:brightness-105 transition-all z-10 hover:z-20"
                  style={{
                    top, height,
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
                    <button onClick={(e) => onDeleteBlock(block.id, e)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive shrink-0"
                      aria-label="Delete block">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  {!compact && <p className="text-[10px] text-muted-foreground truncate">{formatTimeStr(block.startTime)} – {formatTimeStr(block.endTime)}</p>}
                </div>
              );
            })}
            {laidOutGoogleEvents.map(({ block: event, startM, endM, col, cols }) => {
              const eventStart = parseEventBoundary(event.start, event.allDay);
              const eventEnd = parseEventBoundary(event.end, event.allDay);
              const top = minutesToTop(startM);
              const height = event.allDay ? 28 : Math.max(minutesToTop(endM) - top, 22);
              const widthPct = 100 / cols;
              return (
                <a key={`google-${event.id}-${date.toISOString()}`}
                  href={event.htmlLink || undefined}
                  target={event.htmlLink ? "_blank" : undefined}
                  rel={event.htmlLink ? "noreferrer" : undefined}
                  onClick={e => e.stopPropagation()}
                  aria-label={`${event.title}, imported from Google Calendar`}
                  className={`absolute rounded-md border border-blue-500/50 border-dashed bg-blue-500/10 px-2 py-1 overflow-hidden z-10 ${event.htmlLink ? "hover:bg-blue-500/20" : "cursor-default"}`}
                  style={{
                    top,
                    height,
                    left: `calc(${col * widthPct}% + 8px)`,
                    width: `calc(${widthPct}% - ${cols > 1 ? 10 : 16}px)`,
                  }}
                >
                  <p className="truncate text-xs font-semibold text-blue-700 dark:text-blue-300">
                    <CalendarDays className="mr-1 inline h-3 w-3 -mt-0.5" />
                    {event.title}
                  </p>
                  {!event.allDay && height >= 44 && (
                    <p className="truncate text-[10px] text-blue-700/70 dark:text-blue-300/70">
                      {format(eventStart, "h:mm a")} – {format(eventEnd, "h:mm a")}
                    </p>
                  )}
                </a>
              );
            })}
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
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function Schedule() {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const { data: blocks, isLoading } = useGetScheduleBlocks({ query: { queryKey: ["schedule-blocks"] } });
  const createBlock = useCreateScheduleBlock();
  const updateBlock = useUpdateScheduleBlock();
  const deleteBlock = useDeleteScheduleBlock();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCalendarConnectOpen, setIsCalendarConnectOpen] = useState(false);
  const [isConnectingCalendar, setIsConnectingCalendar] = useState(false);
  const [calendarConnectError, setCalendarConnectError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [view, setView] = useState<CalendarView>("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const scrollRef = useRef<HTMLDivElement>(null);
  const googleAccount = user?.externalAccounts.find((account) => account.provider === "google");
  const calendarRange = (() => {
    if (view === "day") return { start: startOfDay(currentDate), end: endOfDay(currentDate) };
    if (view === "week") {
      const start = startOfWeek(currentDate);
      return { start, end: endOfDay(addDays(start, 6)) };
    }
    if (view === "month") return { start: startOfWeek(startOfMonth(currentDate)), end: endOfDay(addDays(startOfWeek(endOfMonth(currentDate)), 6)) };
    return { start: startOfYear(currentDate), end: endOfYear(currentDate) };
  })();
  const googleEventsParams = {
    timeMin: calendarRange.start.toISOString(),
    timeMax: calendarRange.end.toISOString(),
  };
  const {
    data: googleEvents,
    error: googleEventsError,
    isFetching: isFetchingGoogleEvents,
    refetch: refetchGoogleEvents,
  } = useGetGoogleCalendarEvents(
    googleEventsParams,
    {
      query: {
        queryKey: getGetGoogleCalendarEventsQueryKey(googleEventsParams),
        enabled: Boolean(googleAccount),
        retry: false,
        staleTime: 5 * 60_000,
      },
    },
  );

  const defaultForm = { title: "", startTime: "09:00", endTime: "10:00", daysOfWeek: [1,2,3,4,5], color: COLORS[0], focusModeEnabled: true };
  const [form, setForm] = useState(defaultForm);

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Scroll to morning when switching to a time-grid view
  useEffect(() => {
    if (view === "day" || view === "week") {
      setTimeout(() => {
        const gridTop = scrollRef.current?.getBoundingClientRect().top ?? 0;
        window.scrollTo({ top: window.scrollY + gridTop + minutesToTop(SCROLL_TO_HOUR * 60) - 140 });
      }, 0);
    } else {
      window.scrollTo({ top: 0 });
    }
  }, [view]);

  // ── Navigation ────────────────────────────────────────────────────────────

  const goToPrev = () => {
    if (view === "day")   setCurrentDate(d => addDays(d, -1));
    if (view === "week")  setCurrentDate(d => subWeeks(d, 1));
    if (view === "month") setCurrentDate(d => subMonths(d, 1));
    if (view === "year")  setCurrentDate(d => subYears(d, 1));
  };
  const goToNext = () => {
    if (view === "day")   setCurrentDate(d => addDays(d, 1));
    if (view === "week")  setCurrentDate(d => addWeeks(d, 1));
    if (view === "month") setCurrentDate(d => addMonths(d, 1));
    if (view === "year")  setCurrentDate(d => addYears(d, 1));
  };
  const goToToday = () => setCurrentDate(new Date());

  const handleConnectGoogleCalendar = async () => {
    setCalendarConnectError(null);

    if (!googleAccount) {
      setIsCalendarConnectOpen(true);
      return;
    }

    setIsConnectingCalendar(true);
    try {
      await googleAccount.reauthorize({
        additionalScopes: ["https://www.googleapis.com/auth/calendar.readonly"],
        redirectUrl: window.location.href,
      });
      await refetchGoogleEvents();
    } catch {
      setCalendarConnectError("Google Calendar could not be connected. Please try again.");
    } finally {
      setIsConnectingCalendar(false);
    }
  };

  const googleErrorMessage = (() => {
    if (!googleEventsError) return null;
    const apiError = googleEventsError as { status?: number; data?: { error?: string } };
    return apiError.data?.error
      ?? (apiError.status === 403
        ? "Reconnect Google Calendar to restore read-only access."
        : "Google Calendar events could not be loaded.");
  })();

  const headerTitle = () => {
    if (view === "day")   return format(currentDate, "EEEE, MMMM d, yyyy");
    if (view === "month") return format(currentDate, "MMMM yyyy");
    if (view === "year")  return format(currentDate, "yyyy");
    // week
    const weekStart = startOfWeek(currentDate);
    const weekEnd = addDays(weekStart, 6);
    if (weekStart.getMonth() === weekEnd.getMonth())
      return `${format(weekStart, "MMM d")} – ${format(weekEnd, "d, yyyy")}`;
    if (weekStart.getFullYear() === weekEnd.getFullYear())
      return `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")}`;
    return `${format(weekStart, "MMM d, yyyy")} – ${format(weekEnd, "MMM d, yyyy")}`;
  };

  // ── Dialog helpers ────────────────────────────────────────────────────────

  const handleOpenNew = (dayIndex?: number, hour?: number) => {
    const start = hour !== undefined ? `${String(hour).padStart(2, "0")}:00` : "09:00";
    const end   = hour !== undefined ? (hour >= 23 ? "23:59" : `${String(hour + 1).padStart(2, "0")}:00`) : "10:00";
    setForm({ ...defaultForm, startTime: start, endTime: end, daysOfWeek: dayIndex !== undefined ? [dayIndex] : defaultForm.daysOfWeek });
    setEditingId(null);
    setIsDialogOpen(true);
  };
  const handleOpenEdit = (block: any) => {
    setForm({ title: block.title, startTime: block.startTime, endTime: block.endTime, daysOfWeek: block.daysOfWeek, color: block.color || COLORS[0], focusModeEnabled: block.focusModeEnabled });
    setEditingId(block.id);
    setIsDialogOpen(true);
  };
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || form.daysOfWeek.length === 0) return;
    if (timeToMinutes(form.endTime) <= timeToMinutes(form.startTime)) return;
    const onSuccess = () => { queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] }); setIsDialogOpen(false); };
    if (editingId) updateBlock.mutate({ id: editingId, data: form }, { onSuccess });
    else           createBlock.mutate({ data: form }, { onSuccess });
  };
  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteBlock.mutate({ id }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] }) });
  };
  const toggleDay = (idx: number) => {
    setForm(prev => {
      const days = prev.daysOfWeek.includes(idx) ? prev.daysOfWeek.filter(d => d !== idx) : [...prev.daysOfWeek, idx].sort();
      return { ...prev, daysOfWeek: days };
    });
  };

  const invalidTimes = timeToMinutes(form.endTime) <= timeToMinutes(form.startTime);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // ── Week columns ──────────────────────────────────────────────────────────

  const weekStart = startOfWeek(currentDate);
  const weekColumns = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return { date, dayIndex: date.getDay(), label: DAY_NAMES[date.getDay()] };
  });
  const dayColumn = [{ date: currentDate, dayIndex: currentDate.getDay(), label: DAY_NAMES[currentDate.getDay()] }];

  // ── Month grid ────────────────────────────────────────────────────────────

  const monthStart = startOfMonth(currentDate);
  const monthEnd   = endOfMonth(currentDate);
  const calStart   = startOfWeek(monthStart);
  const calEnd     = addDays(startOfWeek(monthEnd), 6);
  const calDays    = eachDayOfInterval({ start: calStart, end: calEnd });

  // ── Year grid ─────────────────────────────────────────────────────────────

  const yearMonths = Array.from({ length: 12 }, (_, i) => new Date(currentDate.getFullYear(), i, 1));

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-6xl mx-auto">
      {/* Page header */}
      <div className="flex items-center justify-between pb-4 gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Schedule</h1>
          <p className="text-muted-foreground mt-1 text-sm">{format(now, "EEEE, MMMM d, yyyy")}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Today + nav */}
          <Button variant="outline" size="sm" className="rounded-lg" onClick={goToToday}>Today</Button>
          <div className="flex items-center">
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={goToPrev}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={goToNext}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <span className="text-sm font-medium min-w-[160px] text-center">{headerTitle()}</span>
          {/* View switcher */}
          <div className="flex rounded-lg border border-border overflow-hidden text-sm">
            {(["day","week","month","year"] as CalendarView[]).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-3 py-1.5 capitalize transition-colors ${view === v ? "bg-primary text-primary-foreground font-medium" : "hover:bg-muted text-muted-foreground"}`}>
                {v}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            onClick={handleConnectGoogleCalendar}
            disabled={isConnectingCalendar}
            className="rounded-xl gap-1.5 h-9"
          >
            <CalendarPlus className="h-4 w-4" />
            {isConnectingCalendar ? "Connecting…" : googleAccount ? "Reconnect Google" : "Connect Google Calendar"}
          </Button>
          {googleAccount && (
            <Button variant="outline" size="icon" onClick={() => refetchGoogleEvents()}
              disabled={isFetchingGoogleEvents} className="h-9 w-9 rounded-xl" aria-label="Refresh Google Calendar events">
              <RefreshCw className={`h-4 w-4 ${isFetchingGoogleEvents ? "animate-spin" : ""}`} />
            </Button>
          )}
          <Button onClick={() => handleOpenNew()} className="rounded-xl shadow-sm gap-1.5 h-9">
            <Plus className="h-4 w-4" /> Add Block
          </Button>
        </div>
      </div>
      {calendarConnectError && (
        <p className="mb-4 text-right text-sm text-destructive" role="alert">
          {calendarConnectError}
        </p>
      )}
      {googleAccount && (
        <div className="mb-4 flex items-center justify-end gap-2 text-xs text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-blue-500 bg-blue-500/10" />
          Google Calendar events are imported read-only
        </div>
      )}
      {googleErrorMessage && (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-right text-sm text-destructive" role="alert">
          {googleErrorMessage}
        </p>
      )}

      <Dialog open={isCalendarConnectOpen} onOpenChange={setIsCalendarConnectOpen}>
        <DialogContent className="h-[min(780px,90dvh)] max-w-[min(1000px,95vw)] overflow-auto p-0">
          <DialogHeader className="border-b border-border px-6 py-4">
            <DialogTitle>Connect Google Calendar</DialogTitle>
          </DialogHeader>
          <div className="flex justify-center overflow-auto p-4 md:p-6">
            <UserProfile
              routing="hash"
              additionalOAuthScopes={{
                google: ["https://www.googleapis.com/auth/calendar.readonly"],
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader><DialogTitle>{editingId ? "Edit Block" : "New Time Block"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5 pt-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Deep Work" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Start Time</Label><TimePicker value={form.startTime} onChange={v => setForm({ ...form, startTime: v })} /></div>
              <div className="space-y-2"><Label>End Time</Label><TimePicker value={form.endTime} onChange={v => setForm({ ...form, endTime: v })} /></div>
            </div>
            {invalidTimes && <p className="text-xs text-destructive">End time must be after start time.</p>}
            <div className="space-y-3">
              <Label>Days</Label>
              <div className="flex gap-1 justify-between">
                {DAY_NAMES.map((day, idx) => (
                  <button key={day} type="button" onClick={() => toggleDay(idx)}
                    className={`h-10 w-10 rounded-full text-sm font-medium transition-all ${form.daysOfWeek.includes(idx) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}>
                    {day.charAt(0)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex gap-2 flex-wrap">
                {COLORS.map(c => (
                  <button key={c} type="button" onClick={() => setForm({ ...form, color: c })}
                    className={`h-7 w-7 rounded-full transition-transform ${form.color === c ? "ring-2 ring-offset-2 ring-foreground scale-110" : "hover:scale-110"}`}
                    style={{ backgroundColor: c }} aria-label={`Color ${c}`} />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border/50">
              <div className="space-y-0.5">
                <Label className="text-base">Focus Mode</Label>
                <p className="text-xs text-muted-foreground">Enforce restrictions during this block</p>
              </div>
              <Switch checked={form.focusModeEnabled} onCheckedChange={c => setForm({ ...form, focusModeEnabled: c })} />
            </div>
            <div className="pt-2 flex justify-between items-center">
              {editingId ? (
                <Button type="button" variant="ghost" className="text-destructive hover:text-destructive gap-1.5"
                  onClick={(e) => { handleDelete(editingId, e as any); setIsDialogOpen(false); }}>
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

      {/* ── Day / Week views ── */}
      {(view === "day" || view === "week") && (() => {
        const cols = view === "week" ? weekColumns : dayColumn;
        return (
          <div className="rounded-2xl border border-border bg-card shadow-sm">
            {/* Column headers */}
            <div className="grid sticky top-0 z-30 bg-card border-b border-border rounded-t-2xl"
              style={{ gridTemplateColumns: `56px repeat(${cols.length}, 1fr)` }}>
              <div />
              {cols.map(({ date, label }) => {
                const today = dateFnsIsToday(date);
                return (
                  <div key={label + date.toISOString()} className="py-3 text-center border-l border-border/60">
                    <span className={`text-xs font-semibold uppercase tracking-wide ${today ? "text-primary" : "text-muted-foreground"}`}>{label}</span>
                    <div className={`mx-auto mt-1 text-sm font-bold ${today ? "text-primary" : "text-foreground/60"}`}>{format(date, "d")}</div>
                  </div>
                );
              })}
            </div>
            <div ref={scrollRef}>
              <TimeGrid columns={cols} blocks={blocks} googleEvents={googleEvents} isLoading={isLoading}
                nowMinutes={nowMinutes} todayDayOfWeek={now.getDay()}
                onClickSlot={handleOpenNew} onEditBlock={handleOpenEdit} onDeleteBlock={handleDelete} />
            </div>
          </div>
        );
      })()}

      {/* ── Month view ── */}
      {view === "month" && (
        <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
          {/* Day-of-week header */}
          <div className="grid grid-cols-7 border-b border-border">
            {DAY_NAMES.map(d => (
              <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">{d}</div>
            ))}
          </div>
          {/* Day cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-border/50">
            {calDays.map(date => {
              const dayIdx = date.getDay();
              const inMonth = isSameMonth(date, currentDate);
              const today = dateFnsIsToday(date);
              const dayBlocks = blocks?.filter(b => b.daysOfWeek.includes(dayIdx)) || [];
              const dayGoogleEvents = googleEvents?.filter(event => eventOverlapsDate(event, date)) || [];
              const dayItems = [
                ...dayBlocks.map(block => ({ kind: "block" as const, item: block })),
                ...dayGoogleEvents.map(event => ({ kind: "google" as const, item: event })),
              ];
              return (
                <div key={date.toISOString()}
                  onClick={() => { setCurrentDate(date); setView("day"); }}
                  className={`min-h-[96px] p-2 cursor-pointer hover:bg-muted/40 transition-colors ${!inMonth ? "bg-muted/10" : ""}`}>
                  <div className={`h-7 w-7 flex items-center justify-center rounded-full text-sm font-medium mb-1 ${today ? "bg-primary text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground/50"}`}>
                    {format(date, "d")}
                  </div>
                  <div className="space-y-0.5">
                    {dayItems.slice(0, 3).map(({ kind, item }) => (
                      kind === "block" ? (
                        <div key={`block-${item.id}`} onClick={e => { e.stopPropagation(); handleOpenEdit(item); }}
                          className="truncate text-[11px] font-medium rounded px-1.5 py-0.5 leading-tight"
                          style={{ backgroundColor: `${item.color || COLORS[0]}22`, color: item.color || COLORS[0] }}>
                          {item.title}
                        </div>
                      ) : (
                        <a key={`google-${item.id}`} href={item.htmlLink || undefined} target={item.htmlLink ? "_blank" : undefined}
                          rel={item.htmlLink ? "noreferrer" : undefined} onClick={e => e.stopPropagation()}
                          className="block truncate rounded border border-dashed border-blue-500/40 bg-blue-500/10 px-1.5 py-0.5 text-[11px] font-medium leading-tight text-blue-700 dark:text-blue-300">
                          {item.title}
                        </a>
                      )
                    ))}
                    {dayItems.length > 3 && (
                      <div className="text-[10px] text-muted-foreground px-1">+{dayItems.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Year view ── */}
      {view === "year" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {yearMonths.map(monthDate => {
            const mStart  = startOfMonth(monthDate);
            const mEnd    = endOfMonth(monthDate);
            const mCalStart = startOfWeek(mStart);
            const mCalEnd   = addDays(startOfWeek(mEnd), 6);
            const mDays     = eachDayOfInterval({ start: mCalStart, end: mCalEnd });
            const isCurrentMonth = monthDate.getMonth() === now.getMonth() && monthDate.getFullYear() === now.getFullYear();
            return (
              <div key={monthDate.toISOString()}
                onClick={() => { setCurrentDate(monthDate); setView("month"); }}
                className="rounded-xl border border-border bg-card p-3 cursor-pointer hover:border-primary/40 hover:shadow-md transition-all">
                <div className={`text-sm font-semibold mb-2 ${isCurrentMonth ? "text-primary" : "text-foreground"}`}>
                  {MONTH_NAMES[monthDate.getMonth()]}
                </div>
                {/* Mini day headers */}
                <div className="grid grid-cols-7 mb-1">
                  {DAY_NAMES.map(d => (
                    <div key={d} className="text-center text-[9px] text-muted-foreground/60 font-medium">{d.charAt(0)}</div>
                  ))}
                </div>
                {/* Mini day cells */}
                <div className="grid grid-cols-7 gap-y-0.5">
                  {mDays.map(date => {
                    const dayIdx = date.getDay();
                    const inMon  = isSameMonth(date, monthDate);
                    const today  = dateFnsIsToday(date);
                    const hasBl  = blocks?.some(b => b.daysOfWeek.includes(dayIdx)) ?? false;
                    const googleEventCount = googleEvents?.filter(event => eventOverlapsDate(event, date)).length ?? 0;
                    return (
                      <div key={date.toISOString()}
                        onClick={event => {
                          if (!inMon || googleEventCount === 0) return;
                          event.stopPropagation();
                          setCurrentDate(date);
                          setView("day");
                        }}
                        className={`flex flex-col items-center ${inMon && googleEventCount > 0 ? "cursor-pointer" : ""}`}
                        aria-label={googleEventCount > 0 ? `${googleEventCount} Google Calendar ${googleEventCount === 1 ? "event" : "events"} on ${format(date, "MMMM d")}` : undefined}>
                        <span className={`text-[10px] w-5 h-5 flex items-center justify-center rounded-full leading-none
                          ${today ? "bg-primary text-primary-foreground font-bold" : inMon ? "text-foreground" : "text-muted-foreground/30"}`}>
                          {format(date, "d")}
                        </span>
                        {inMon && (hasBl || googleEventCount > 0) && (
                          <div className="mt-0.5 flex min-h-2 items-center gap-0.5">
                            {hasBl && <span className="h-1 w-1 rounded-full bg-primary/60" />}
                            {googleEventCount > 0 && (
                              <span className="min-w-2 rounded-sm bg-blue-500 px-0.5 text-center text-[7px] font-bold leading-2 text-white">
                                {googleEventCount > 9 ? "9+" : googleEventCount}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
