import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Bot,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { FamilyLedgerLogo } from '@/components/brand/FamilyLedgerLogo';
import { Button } from '@/components/ui/button';
import { useSession } from '@/hooks/use-session';

const FEATURES = [
  {
    icon: BellRing,
    title: 'Instant UPI & SMS Auto-Popup',
    description:
      'Every time you pay via GPay, PhonePe, Paytm, card, or bank SMS on Android, a pre-filled Add Expense popup appears automatically.',
    accent: 'text-accent bg-accent/10 border-accent/25',
  },
  {
    icon: Bot,
    title: 'Groq AI Finance Assistant',
    description:
      'Chat at lightning speed about your household spending, category spikes, member splits, or general saving and tax questions.',
    accent: 'text-violet-300 bg-violet-500/10 border-violet-500/25',
  },
  {
    icon: Users,
    title: 'Shared Family Ledger',
    description:
      'One real-time workspace for your whole household with role-based permissions, budgets, monthly analytics, and clean settlements.',
    accent: 'text-sky-300 bg-sky-500/10 border-sky-500/25',
  },
  {
    icon: ShieldCheck,
    title: 'Private & Mobile-First',
    description:
      'Built for phones and desktops alike with dark obsidian visuals, zero tracking clutter, and row-level database security.',
    accent: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25',
  },
];

/**
 * Public landing page for FamilyLedger (`/`).
 * Preserves the exact BrandMark logo and adapts cleanly to mobile & desktop.
 */
export function LandingPage() {
  const { session } = useSession();

  const isAndroidShell =
    typeof navigator !== 'undefined' &&
    (navigator.userAgent.includes('AndroidFamilyLedger') ||
      typeof window.FamilyLedgerAndroid !== 'undefined');

  if (isAndroidShell) {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-canvas text-content">
      {/* Ambient obsidian + violet/cyan glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(139,92,246,0.16),transparent_42%),radial-gradient(circle_at_85%_20%,rgba(45,212,191,0.12),transparent_38%)]" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/">
            <FamilyLedgerLogo />
          </Link>
          <div className="flex items-center gap-2.5">
            {session ? (
              <Button asChild size="sm">
                <Link to="/app">
                  Open Dashboard
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <Link to="/auth">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/auth">
                    Get started
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7 animate-fade-in-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
              <Sparkles className="size-3.5 text-accent" />
              Shared Family Finance · Auto UPI Capture · Groq AI
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-content sm:text-5xl sm:leading-[1.1]">
              Track every family rupee{' '}
              <span className="bg-gradient-to-r from-accent via-sky-300 to-violet-400 bg-clip-text text-transparent">
                without lifting a finger.
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-content-muted sm:text-base">
              FamilyLedger brings your household expenses, smart budgets, member settlements,
              instant Android payment popups, and a fast Groq AI assistant into one calm dark
              workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="animate-glow-pulse">
                <Link to={session ? '/app' : '/auth'}>
                  {session ? 'Go to Dashboard' : 'Start Free Household'}
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#features">Explore features</a>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-content-subtle">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-accent" />
                Works on Android & Web
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-accent" />
                Pre-filled UPI & Card Popups
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-accent" />
                Real-time Family Sync
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-line-strong bg-surface/90 p-2 shadow-pop animate-float-slow">
              <img
                src="/images/hero-finance.jpg"
                alt="FamilyLedger dark obsidian analytics preview"
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
              <div className="mt-2 flex items-center justify-between rounded-2xl border border-line bg-surface-raised/90 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-accent/15 text-accent">
                    <Smartphone className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-content">UPI Payment Detected</p>
                    <p className="text-[11px] text-content-subtle">₹249 · Swiggy · Food</p>
                  </div>
                </div>
                <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-ink">
                  Auto-filled
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Features Grid */}
        <section id="features" className="mt-20 space-y-6">
          <div className="max-w-xl space-y-1.5">
            <p className="label-caps text-accent">Built for real households</p>
            <h2 className="text-2xl font-bold tracking-tight text-content sm:text-3xl">
              Everything you need to stay on top of shared money
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="glass-card p-5">
                <div
                  className={`mb-3 inline-flex size-10 items-center justify-center rounded-xl border ${f.accent}`}
                >
                  <f.icon className="size-5" />
                </div>
                <h3 className="text-base font-semibold text-content">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-content-muted sm:text-sm">
                  {f.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface/50 py-6 text-center text-xs text-content-subtle">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <span>FamilyLedger — Shared household expense tracker</span>
          <div className="flex items-center gap-4">
            <Link to="/auth" className="hover:text-content">
              Sign in
            </Link>
            <Link to="/app" className="hover:text-content">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
