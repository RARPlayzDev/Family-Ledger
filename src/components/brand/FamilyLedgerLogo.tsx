import { cn } from '@/lib/utils';

/**
 * Sleek Z-ribbon FamilyLedger brand mark (violet-to-cyan geometric ribbon).
 */
export function FamilyLedgerIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('size-8 shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fl-z-top" x1="4" y1="6" x2="36" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="fl-z-bottom" x1="4" y1="20" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      {/* Top skewed ribbon */}
      <path d="M6 7H24L34 19H16L6 7Z" fill="url(#fl-z-top)" />
      {/* Bottom skewed ribbon */}
      <path d="M6 19H24L34 33H16L6 19Z" fill="url(#fl-z-bottom)" />
    </svg>
  );
}

export function FamilyLedgerLogo({
  subtitle,
  compact = false,
  className,
}: {
  subtitle?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <FamilyLedgerIcon className={compact ? 'size-7' : 'size-8'} />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold tracking-tight text-content sm:text-base">
          FamilyLedger
        </p>
        {subtitle ? (
          <p className="truncate text-[10px] text-content-subtle">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
