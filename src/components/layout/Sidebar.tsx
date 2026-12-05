import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/avatar';
import { FamilyLedgerIcon } from '@/components/brand/FamilyLedgerLogo';
import { PRIMARY_NAV, SECONDARY_NAV } from '@/components/layout/nav-items';
import { useSession } from '@/hooks/use-session';

function railLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'group relative flex size-10 items-center justify-center rounded-xl transition-all duration-200',
    isActive
      ? 'bg-accent text-accent-ink shadow-soft'
      : 'text-content-muted hover:bg-surface-hover hover:text-content',
  );
}

/**
 * Sleek desktop icon rail (inspired by modern dark fintech shells).
 * Hidden below `lg` in favour of the mobile bottom navigation.
 */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { displayName, profile, signOut } = useSession();

  return (
    <div className="flex h-full w-[72px] flex-col items-center border-r border-line bg-surface/80 py-4 backdrop-blur-md">
      <NavLink
        to="/app"
        end
        aria-label="FamilyLedger Home"
        className="mb-6 flex size-10 items-center justify-center rounded-xl transition-transform hover:scale-105"
      >
        <FamilyLedgerIcon className="size-8" />
      </NavLink>

      <nav className="flex flex-1 flex-col items-center gap-2 overflow-y-auto py-1">
        {PRIMARY_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            title={item.label}
            aria-label={item.label}
            className={railLinkClass}
          >
            <item.icon className="size-4.5" />
          </NavLink>
        ))}

        <div className="my-2 h-px w-7 bg-line" />

        {SECONDARY_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            title={item.label}
            aria-label={item.label}
            className={railLinkClass}
          >
            <item.icon className="size-4.5" />
          </NavLink>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-3 border-t border-line pt-3">
        <Avatar name={displayName} src={profile?.avatar_url ?? null} size="sm" />
        <button
          type="button"
          onClick={() => void signOut()}
          title="Sign out"
          aria-label="Sign out"
          className="flex size-9 items-center justify-center rounded-xl text-content-muted transition-colors hover:bg-surface-hover hover:text-danger"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}
