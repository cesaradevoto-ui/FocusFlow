import { useEffect, useRef } from 'react';
import { ClerkProvider, Show, SignIn, SignUp, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Redirect, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { TimerProvider } from '@/contexts/timer';
import { CoinsProvider } from '@/contexts/coins';
import { ThemeProvider } from '@/contexts/theme';
import { MusicProvider } from '@/contexts/music';
import { ArrowRight, CheckCircle2, Clock3, Sparkles, Timer as TimerIcon } from 'lucide-react';

import { AppLayout } from '@/components/layout/AppLayout';
import Dashboard from '@/pages/dashboard';
import FocusPage from '@/pages/focus';
import Schedule from '@/pages/schedule';
import Restrictions from '@/pages/restrictions';
import Assistant from '@/pages/assistant';
import Account from '@/pages/account';
import Admin from '@/pages/admin';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: 'top' as const,
    socialButtonsVariant: 'blockButton' as const,
  },
  variables: {
    colorPrimary: '#995FA3',
    colorForeground: '#0F084B',
    colorMutedForeground: '#62577a',
    colorDanger: '#d12d4f',
    colorBackground: '#ffffff',
    colorInput: '#faf8fc',
    colorInputForeground: '#0F084B',
    colorNeutral: '#d8cde0',
    fontFamily: 'Outfit, sans-serif',
    borderRadius: '0.75rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-2xl shadow-[#0F084B]/15 border border-[#E8E1EF]',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#0F084B] font-semibold',
    headerSubtitle: 'text-[#62577a]',
    socialButtonsBlockButtonText: 'text-[#0F084B] font-medium',
    formFieldLabel: 'text-[#0F084B] font-medium',
    footerActionLink: 'text-[#995FA3] font-semibold hover:text-[#7e4787]',
    footerActionText: 'text-[#62577a]',
    dividerText: 'text-[#62577a]',
    identityPreviewEditButton: 'text-[#995FA3]',
    formFieldSuccessText: 'text-emerald-700',
    alertText: 'text-[#0F084B]',
    logoBox: 'mb-3',
    logoImage: 'h-11 w-11',
    socialButtonsBlockButton: 'border-[#d8cde0] hover:bg-[#f7f2f8]',
    formButtonPrimary: 'bg-[#995FA3] hover:bg-[#7e4787] text-white',
    formFieldInput: 'bg-[#faf8fc] border-[#d8cde0] text-[#0F084B]',
    footerAction: 'bg-[#faf8fc]',
    dividerLine: 'bg-[#d8cde0]',
    alert: 'bg-[#f4eff6] border-[#d8cde0]',
    otpCodeFieldInput: 'border-[#d8cde0] text-[#0F084B]',
    formFieldRow: 'gap-2',
    main: 'gap-5',
  },
};

function LandingPage() {
  return (
    <div className="min-h-[100dvh] overflow-hidden bg-[#0F084B] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_14%_20%,rgba(153,95,163,0.45),transparent_32%),radial-gradient(circle_at_88%_12%,rgba(86,227,159,0.2),transparent_27%)]" />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6 lg:px-8">
        <div className="flex items-center gap-3 font-semibold text-lg tracking-tight">
          <img src={`${basePath}/logo.svg`} alt="" className="h-9 w-9" />
          FocusFlow
        </div>
        <Link href="/sign-in" className="text-sm font-medium text-[#E8E1EF] transition hover:text-white">Sign in</Link>
      </header>
      <main className="relative mx-auto grid max-w-6xl gap-14 px-6 pb-16 pt-14 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:px-8 lg:pt-24">
        <section>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#56E39F]/30 bg-[#56E39F]/10 px-3 py-1.5 text-sm font-medium text-[#a8f4ce]">
            <Sparkles className="h-4 w-4" /> Focus that feels rewarding
          </div>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Make space for what <span className="text-[#56E39F]">matters.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-[#E8E1EF]/85">
            FocusFlow turns your tasks, focus sessions, and routines into a calm daily rhythm you can actually keep.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/sign-up" className="inline-flex items-center gap-2 rounded-xl bg-[#56E39F] px-5 py-3 font-semibold text-[#0F084B] transition hover:bg-[#7cedb2]">
              Create account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/sign-in" className="inline-flex items-center rounded-xl border border-white/20 px-5 py-3 font-semibold text-white transition hover:bg-white/10">
              Sign in
            </Link>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-[#E8E1EF]/80">
            {['Plan your priorities', 'Stay in deep focus', 'Build consistent habits'].map((item) => (
              <span key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#56E39F]" />{item}</span>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur sm:p-7">
          <div className="rounded-2xl bg-[#fbf9fc] p-5 text-[#0F084B] shadow-xl">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-[#62577a]">Today’s focus</p><h2 className="mt-1 text-xl font-semibold">Design sprint</h2></div>
              <div className="rounded-xl bg-[#56E39F]/25 p-3"><TimerIcon className="h-5 w-5 text-[#0F084B]" /></div>
            </div>
            <div className="mt-7 rounded-xl bg-[#0F084B] p-5 text-white">
              <div className="flex items-center justify-between text-sm text-[#E8E1EF]"><span>Focus session</span><span>25:00</span></div>
              <div className="my-4 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full w-2/3 rounded-full bg-[#56E39F]" /></div>
              <button type="button" className="w-full rounded-lg bg-[#995FA3] py-2.5 text-sm font-semibold">Keep flowing</button>
            </div>
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-[#E8E1EF] p-4">
              <Clock3 className="h-5 w-5 text-[#995FA3]" /><div><p className="font-medium">Your next break</p><p className="text-sm text-[#62577a]">A mindful reset in 12 minutes</p></div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function HomeRedirect() {
  return <><Show when="signed-in"><Redirect to="/dashboard" /></Show><Show when="signed-out"><LandingPage /></Show></>;
}

function SignInPage() {
  return <div className="min-h-[100dvh] bg-[#0F084B] bg-[radial-gradient(circle_at_top_right,rgba(153,95,163,.55),transparent_38%)] flex items-center justify-center px-4"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></div>;
}

function SignUpPage() {
  return <div className="min-h-[100dvh] bg-[#0F084B] bg-[radial-gradient(circle_at_top_right,rgba(86,227,159,.25),transparent_38%)] flex items-center justify-center px-4"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></div>;
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => addListener(({ user }) => {
    const userId = user?.id ?? null;
    if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) queryClient.clear();
    prevUserIdRef.current = userId;
  }), [addListener, queryClient]);
  return null;
}

function SignedInApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <ClerkQueryClientCacheInvalidator />
      <TooltipProvider><CoinsProvider><ThemeProvider><MusicProvider><TimerProvider>
        <AppLayout><Switch>
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/focus" component={FocusPage} />
          <Route path="/tasks" component={FocusPage} /><Route path="/timer" component={FocusPage} />
          <Route path="/schedule" component={Schedule} />
          <Route path="/assistant" component={Assistant} />
          <Route path="/restrictions" component={Restrictions} />
          <Route path="/account" component={Account} />
          <Route path="/shop" component={Account} /><Route path="/settings" component={Account} />
          <Route path="/admin" component={Admin} /><Route component={NotFound} />
        </Switch></AppLayout>
      </TimerProvider></MusicProvider></ThemeProvider></CoinsProvider><Toaster /></TooltipProvider>
    </QueryClientProvider>
  );
}

function ProtectedApp() {
  return (
    <><Show when="signed-in"><SignedInApp /></Show><Show when="signed-out"><Redirect to="/" /></Show></>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider publishableKey={clerkPubKey} proxyUrl={clerkProxyUrl} appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`}
      localization={{ signIn: { start: { title: 'Welcome back to FocusFlow', subtitle: 'Return to your calm, focused day.' } }, signUp: { start: { title: 'Start your FocusFlow', subtitle: 'Create a space for your best work.' } } }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}>
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/dashboard" component={ProtectedApp} /><Route path="/focus" component={ProtectedApp} />
        <Route path="/tasks" component={ProtectedApp} /><Route path="/timer" component={ProtectedApp} />
        <Route path="/schedule" component={ProtectedApp} />
        <Route path="/assistant" component={ProtectedApp} />
        <Route path="/restrictions" component={ProtectedApp} /><Route path="/account" component={ProtectedApp} />
        <Route path="/shop" component={ProtectedApp} /><Route path="/settings" component={ProtectedApp} />
        <Route path="/admin" component={ProtectedApp} />
        <Route component={ProtectedApp} />
      </Switch>
    </ClerkProvider>
  );
}

function App() {
  return <WouterRouter base={basePath}><ClerkProviderWithRoutes /></WouterRouter>;
}
export default App;
