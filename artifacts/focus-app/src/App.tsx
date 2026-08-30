import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { TimerProvider } from '@/contexts/timer';
import { CoinsProvider } from '@/contexts/coins';
import { ThemeProvider } from '@/contexts/theme';
import { MusicProvider } from '@/contexts/music';

import { AppLayout } from '@/components/layout/AppLayout';
import Dashboard from '@/pages/dashboard';
import Tasks from '@/pages/tasks';
import Timer from '@/pages/timer';
import Schedule from '@/pages/schedule';
import Restrictions from '@/pages/restrictions';
import Shop from '@/pages/shop';
import SettingsPage from '@/pages/settings';
import Admin from '@/pages/admin';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/tasks" component={Tasks} />
        <Route path="/timer" component={Timer} />
        <Route path="/schedule" component={Schedule} />
        <Route path="/restrictions" component={Restrictions} />
        <Route path="/shop" component={Shop} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/admin" component={Admin} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <CoinsProvider>
          <ThemeProvider>
          <MusicProvider>
          <TimerProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <Router />
            </WouterRouter>
          </TimerProvider>
          </MusicProvider>
          </ThemeProvider>
        </CoinsProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
