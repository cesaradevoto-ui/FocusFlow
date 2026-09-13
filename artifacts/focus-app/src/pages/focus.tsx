import { Focus as FocusIcon } from "lucide-react";
import Tasks from "@/pages/tasks";
import Timer from "@/pages/timer";

export default function FocusPage() {
  return (
    <div className="space-y-14">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <FocusIcon className="h-7 w-7 text-primary" />
          Focus
        </h1>
        <p className="text-muted-foreground">
          Organize what matters, then give it your full attention.
        </p>
      </div>

      <section aria-labelledby="focus-tasks-heading" className="space-y-5">
        <h2 id="focus-tasks-heading" className="text-xl font-medium tracking-tight">
          Tasks
        </h2>
        <Tasks />
      </section>

      <section aria-labelledby="focus-timer-heading" className="space-y-5 border-t border-border/50 pt-12">
        <h2 id="focus-timer-heading" className="text-xl font-medium tracking-tight">
          Focus Timer
        </h2>
        <Timer />
      </section>
    </div>
  );
}