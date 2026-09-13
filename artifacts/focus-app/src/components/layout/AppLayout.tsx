import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Timer, Calendar as CalendarIcon, Shield, Menu, ShieldCheck, LogOut, UserRound, Focus as FocusIcon, MessageCircle, Clock3 } from "lucide-react";
import { useClerk } from "@clerk/react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCoins } from "@/contexts/coins";
import { useTheme } from "@/contexts/theme";
import { DayScene } from "@/components/themes/DayScene";
import { NatureScene } from "@/components/themes/NatureScene";
import { SpaceScene } from "@/components/themes/SpaceScene";

function ThemeSceneLayer({ showcase }: { showcase: boolean }) {
  const { activeTheme } = useTheme();
  if (activeTheme === "nature") return <NatureScene showcase={showcase} />;
  if (activeTheme === "space") return <SpaceScene showcase={showcase} />;
  return <DayScene showcase={showcase} />;
}

function CoinBadge() {
  const { coins } = useCoins();
  return (
    <div
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-sm font-semibold"
      data-testid="coin-balance"
    >
      <span className="h-4 w-4 rounded-full bg-amber-400 border-2 border-amber-500 shrink-0" aria-hidden />
      {coins}
    </div>
  );
}

function LiveClock({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className={`items-center gap-2 rounded-full border border-border/60 bg-card/90 font-semibold tabular-nums text-foreground shadow-sm backdrop-blur-md ${
        compact ? "flex px-2.5 py-1.5 text-xs" : "hidden px-3.5 py-2 text-sm md:flex"
      }`}
      aria-label={`Current time: ${now.toLocaleTimeString()}`}
      title={now.toLocaleDateString(undefined, { dateStyle: "full" })}
    >
      <Clock3 className={compact ? "h-3.5 w-3.5 text-primary" : "h-4 w-4 text-primary"} aria-hidden />
      <time dateTime={now.toISOString()}>
        {now.toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
          second: compact ? undefined : "2-digit",
        })}
      </time>
    </div>
  );
}

const NAV_ITEMS = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Focus", href: "/focus", icon: FocusIcon },
  { name: "Schedule", href: "/schedule", icon: CalendarIcon },
  { name: "Assistant", href: "/assistant", icon: MessageCircle },
  { name: "Restrictions", href: "/restrictions", icon: Shield },
  { name: "Account", href: "/account", icon: UserRound },
  { name: "Admin", href: "/admin", icon: ShieldCheck },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { activeTheme } = useTheme();
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '') || "/";
  const isDashboard = location === "/dashboard";
  const isAssistant = location === "/assistant";
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [backgroundShowcase, setBackgroundShowcase] = useState(false);
  const backgroundViewRef = useRef<HTMLDivElement>(null);
  const logout = () => signOut({ redirectUrl: basePath });

  useEffect(() => {
    if (!isDashboard || !backgroundViewRef.current) {
      setBackgroundShowcase(false);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setBackgroundShowcase(entry.isIntersecting && entry.intersectionRatio >= 0.35),
      { threshold: [0, 0.35, 0.7] },
    );

    observer.observe(backgroundViewRef.current);
    return () => observer.disconnect();
  }, [isDashboard]);

  const NavLinks = ({ inSidebar = false }: { inSidebar?: boolean }) => (
    <div className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const isActive = item.href === "/account"
          ? ["/account", "/shop", "/settings"].includes(location)
          : item.href === "/focus"
            ? ["/focus", "/tasks", "/timer"].includes(location)
          : location === item.href;
        return (
          <Link key={item.href} href={item.href}>
            <div
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 cursor-pointer ${
                inSidebar
                  ? isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  : isActive
                    ? "bg-primary text-primary-foreground font-medium shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {item.name}
            </div>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className={`min-h-[100dvh] w-full flex bg-background ${isDashboard ? `app-theme-${activeTheme}` : ""}`}>
      {isDashboard && <ThemeSceneLayer showcase={backgroundShowcase} />}
      <div className="fixed right-6 top-5 z-30">
        <LiveClock />
      </div>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r border-sidebar-border bg-sidebar px-4 py-6 sticky top-0 h-dvh self-start relative z-10">
        <div className="flex items-center gap-3 px-2 mb-10">
          <div className="h-8 w-8 rounded-lg bg-sidebar-primary flex items-center justify-center text-sidebar-primary-foreground">
            <Timer className="h-5 w-5" />
          </div>
          <span className="font-semibold text-lg tracking-tight text-sidebar-foreground flex-1">FocusFlow</span>
          <CoinBadge />
        </div>
        <nav className="flex-1">
          <NavLinks inSidebar />
        </nav>
        <Button
          variant="ghost"
          onClick={() => setLogoutDialogOpen(true)}
          className="justify-start gap-3 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        >
          <LogOut className="h-5 w-5" /> Log out
        </Button>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between px-4 h-16 border-b border-border/50 bg-card">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
              <Timer className="h-4 w-4" />
            </div>
            <span className="font-semibold tracking-tight">FocusFlow</span>
          </div>
          <div className="flex items-center gap-2">
          <LiveClock compact />
          <CoinBadge />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLogoutDialogOpen(true)}
              className="h-10 w-10"
              aria-label="Log out"
            >
             <LogOut className="h-5 w-5" />
           </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 pt-10">
              <NavLinks />
            </SheetContent>
          </Sheet>
          </div>
        </header>

        {/* Main Content */}
        <main className={`flex-1 w-full ${isAssistant ? "max-w-none p-0" : "p-4 md:px-8 md:pb-8 md:pt-20 lg:px-10 lg:pb-10 lg:pt-20 max-w-5xl mx-auto"}`}>
          {children}
          {isDashboard && (
            <div
              ref={backgroundViewRef}
              className="min-h-[100dvh]"
              aria-hidden="true"
              data-testid="dashboard-background-view"
            />
          )}
        </main>
      </div>
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Log out of FocusFlow?</AlertDialogTitle>
            <AlertDialogDescription>
              Your account data is saved securely. You can sign back in anytime to continue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay signed in</AlertDialogCancel>
            <AlertDialogAction onClick={logout}>Log out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
