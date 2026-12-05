import { Wallet, Wrench } from 'lucide-react';
import { adminSettings } from '@/config/admin-settings';

/**
 * Full-screen maintenance notice shown when `adminSettings.maintenanceMode` is `true`.
 */
export function MaintenanceScreen() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-canvas px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(124,58,237,0.18),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(45,212,191,0.12),transparent_45%)]" />
      <div className="relative w-full max-w-md rounded-2xl border border-line-strong bg-surface/90 p-8 text-center shadow-pop backdrop-blur-xl animate-fade-in-up">
        <div className="mx-auto mb-5 flex items-center justify-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink shadow-soft">
            <Wallet className="size-4.5" />
          </span>
          <span className="text-base font-semibold tracking-tight text-content">FamilyLedger</span>
        </div>
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/10 text-violet-300">
          <Wrench className="size-6 animate-pulse" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-content">
          {adminSettings.maintenanceTitle}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-content-muted">
          {adminSettings.maintenanceMessage}
        </p>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface-raised px-3.5 py-1.5 text-xs font-medium text-content-subtle">
          <span className="size-2 rounded-full bg-amber-400 animate-pulse" />
          {adminSettings.maintenanceEta}
        </div>
      </div>
    </div>
  );
}
