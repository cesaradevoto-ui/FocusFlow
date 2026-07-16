import { useState } from "react";
import { useGetRestrictions, useCreateRestriction, useDeleteRestriction, useToggleRestriction } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Shield, Plus, Globe, Smartphone, Trash2, AlertTriangle } from "lucide-react";

export default function Restrictions() {
  const queryClient = useQueryClient();
  const { data: restrictions, isLoading } = useGetRestrictions({ query: { queryKey: ["restrictions"] } });
  
  const createRestriction = useCreateRestriction();
  const deleteRestriction = useDeleteRestriction();
  const toggleRestriction = useToggleRestriction();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: "", url: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return;

    createRestriction.mutate({ 
      data: { 
        name: form.name, 
        url: form.url || undefined,
        isActive: true 
      } 
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["restrictions"] });
        setIsDialogOpen(false);
        setForm({ name: "", url: "" });
      }
    });
  };

  const handleToggle = (id: number, isActive: boolean) => {
    toggleRestriction.mutate({ id, data: { isActive: !isActive } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["restrictions"] })
    });
  };

  const handleDelete = (id: number) => {
    deleteRestriction.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["restrictions"] })
    });
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">App Blocker</h1>
          <p className="text-muted-foreground mt-1">Remove temptations during focus blocks.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl shadow-sm gap-2">
              <Plus className="h-4 w-4" /> Add Restriction
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add to Blocklist</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>App or Website Name</Label>
                <Input 
                  value={form.name} 
                  onChange={e => setForm({...form, name: e.target.value})} 
                  placeholder="e.g. Twitter, Instagram" 
                  autoFocus 
                />
              </div>
              <div className="space-y-2">
                <Label>URL (for websites)</Label>
                <Input 
                  value={form.url} 
                  onChange={e => setForm({...form, url: e.target.value})} 
                  placeholder="e.g. twitter.com" 
                />
              </div>
              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={!form.name || createRestriction.isPending}>
                  {createRestriction.isPending ? "Adding..." : "Add to Blocklist"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 flex items-start gap-4">
        <div className="bg-primary/10 p-3 rounded-full text-primary shrink-0">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">How Restrictions Work</h3>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            These apps and sites will be automatically blocked during your scheduled <strong>Focus Mode</strong> blocks. 
            You can also toggle them manually here at any time. When a distraction is blocked, trying to open it will gently redirect you back to your tasks.
          </p>
        </div>
      </div>

      <div className="bg-card border border-border shadow-sm rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 divide-y divide-border/50">
          {isLoading ? (
            Array(3).fill(0).map((_, i) => (
              <div key={i} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4 w-1/2">
                  <div className="w-10 h-10 bg-muted/50 rounded-xl animate-pulse" />
                  <div className="space-y-2 w-full">
                    <div className="h-4 bg-muted/50 rounded w-1/2 animate-pulse" />
                    <div className="h-3 bg-muted/50 rounded w-1/3 animate-pulse" />
                  </div>
                </div>
                <div className="w-10 h-6 bg-muted/50 rounded-full animate-pulse" />
              </div>
            ))
          ) : restrictions && restrictions.length > 0 ? (
            restrictions.map(item => (
              <div key={item.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors group">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.isActive ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}`}>
                    {item.url ? <Globe className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
                  </div>
                  <div>
                    <p className={`font-medium ${!item.isActive && "text-muted-foreground"}`}>{item.name}</p>
                    {item.url && <p className="text-sm text-muted-foreground">{item.url}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => handleDelete(item.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground w-12 text-right">
                      {item.isActive ? "BLOCKED" : "ALLOWED"}
                    </span>
                    <Switch 
                      checked={item.isActive} 
                      onCheckedChange={() => handleToggle(item.id, item.isActive)}
                      className="data-[state=checked]:bg-destructive"
                    />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-12 text-center text-muted-foreground">
              <Shield className="mx-auto h-12 w-12 mb-4 opacity-20" />
              <p className="font-medium text-foreground">No restrictions set</p>
              <p className="text-sm mt-1">Add apps or websites that distract you.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
