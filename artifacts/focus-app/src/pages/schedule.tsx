import { useState } from "react";
import { useGetScheduleBlocks, useCreateScheduleBlock, useUpdateScheduleBlock, useDeleteScheduleBlock } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, Plus, Clock, Shield } from "lucide-react";
import { format, parse } from "date-fns";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function Schedule() {
  const queryClient = useQueryClient();
  const { data: blocks, isLoading } = useGetScheduleBlocks({ query: { queryKey: ["schedule-blocks"] } });
  
  const createBlock = useCreateScheduleBlock();
  const updateBlock = useUpdateScheduleBlock();
  const deleteBlock = useDeleteScheduleBlock();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  const defaultForm = {
    title: "",
    startTime: "09:00",
    endTime: "11:00",
    daysOfWeek: [1,2,3,4,5],
    color: "#0f766e", // primary-ish
    focusModeEnabled: true
  };
  const [form, setForm] = useState(defaultForm);

  const handleOpenNew = () => {
    setForm(defaultForm);
    setEditingId(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (block: any) => {
    setForm({
      title: block.title,
      startTime: block.startTime,
      endTime: block.endTime,
      daysOfWeek: block.daysOfWeek,
      color: block.color,
      focusModeEnabled: block.focusModeEnabled
    });
    setEditingId(block.id);
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title) return;

    if (editingId) {
      updateBlock.mutate({ id: editingId, data: form }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] });
          setIsDialogOpen(false);
        }
      });
    } else {
      createBlock.mutate({ data: form }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] });
          setIsDialogOpen(false);
        }
      });
    }
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteBlock.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["schedule-blocks"] })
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

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Schedule</h1>
          <p className="text-muted-foreground mt-1">Structure your week with dedicated focus blocks.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <Button onClick={handleOpenNew} className="rounded-xl shadow-sm gap-2">
            <Plus className="h-4 w-4" /> Add Block
          </Button>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Block" : "New Time Block"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-5 pt-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="e.g. Deep Work" autoFocus />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Time</Label>
                  <Input type="time" value={form.startTime} onChange={e => setForm({...form, startTime: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>End Time</Label>
                  <Input type="time" value={form.endTime} onChange={e => setForm({...form, endTime: e.target.value})} />
                </div>
              </div>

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

              <div className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border border-border/50">
                <div className="space-y-0.5">
                  <Label className="text-base">Focus Mode</Label>
                  <p className="text-xs text-muted-foreground">Enforce restrictions during this block</p>
                </div>
                <Switch 
                  checked={form.focusModeEnabled} 
                  onCheckedChange={(c) => setForm({...form, focusModeEnabled: c})} 
                />
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!form.title || form.daysOfWeek.length === 0}>Save Block</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
        {DAYS.map((day, dayIndex) => {
          const dayBlocks = blocks?.filter(b => b.daysOfWeek.includes(dayIndex)).sort((a, b) => a.startTime.localeCompare(b.startTime)) || [];
          const isToday = new Date().getDay() === dayIndex;
          
          return (
            <div key={day} className="flex flex-col h-full min-h-[400px]">
              <div className={`text-center py-2 mb-4 rounded-lg font-medium text-sm ${isToday ? "bg-primary/10 text-primary border border-primary/20" : "text-muted-foreground"}`}>
                {day}
              </div>
              <div className="flex-1 space-y-3 relative">
                {/* Timeline lines could go here in a more advanced implementation */}
                
                {isLoading ? (
                  <div className="w-full h-24 bg-muted/20 rounded-xl animate-pulse" />
                ) : dayBlocks.map(block => (
                  <div 
                    key={block.id} 
                    onClick={() => handleOpenEdit(block)}
                    className="p-3 rounded-xl border border-border shadow-sm cursor-pointer hover:shadow-md transition-all hover:-translate-y-0.5 bg-card relative group overflow-hidden"
                  >
                    <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: block.color || "var(--primary)" }} />
                    <div className="pl-2">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-medium text-sm leading-tight pr-4">{block.title}</h4>
                        <button 
                          onClick={(e) => handleDelete(block.id, e)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive absolute right-2 top-2"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
                        <Clock className="h-3 w-3" />
                        {formatTimeStr(block.startTime)} - {formatTimeStr(block.endTime)}
                      </div>
                      {block.focusModeEnabled && (
                        <div className="mt-2 flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold text-primary">
                          <Shield className="h-3 w-3" /> Focus
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
