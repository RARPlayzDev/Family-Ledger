import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/avatar';
import { FamilyLedgerIcon, FamilyLedgerLogo } from '@/components/brand/FamilyLedgerLogo';
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from '@/components/layout/nav-items';
import { useSession } from '@/hooks/use-session';
import { useHousehold } from '@/hooks/use-household';

function SidebarLink({
  item,
  expanded,
  onNavigate,
}: {
  item: NavItem;
  expanded: boolean;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={expanded ? undefined : item.label}
      aria-label={item.label}
      className={({ isActive }) =>
        cn(
          'flex min-touch items-center rounded-xl transition-all duration-200',
          expanded ? 'gap-3 px-3 py-2 text-sm font-medium' : 'size-10 justify-center',
          isActive
            ? 'bg-accent text-accent-ink shadow-soft'
            : 'text-content-muted hover:bg-surface-hover hover:text-content',
        )
      }
    >
      <item.icon className="size-4.5 shrink-0" />
      {expanded ? <span className="truncate">{item.label}</span> : null}
    </NavLink>
  );
}

/**
 * Expandable desktop sidebar (collapsed icon rail <-> full labelled sidebar).
 * Hidden below `lg` in favour of the mobile bottom navigation.
 */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const [expanded, setExpanded] = useState(true);
  const { displayName, email, profile, signOut } = useSession();
  const { householdName } = useHousehold();

  return (
    <div
      className={cn(
        'flex h-full flex-col border-r border-line bg-surface/85 py-4 backdrop-blur-md transition-all duration-200',
        expanded ? 'w-60 px-3' : 'w-[72px] items-center px-2',
      )}
    >
      {/* Header: Z-logo beside FamilyLedger + collapse/expand button */}
      <div
        className={cn(
          'mb-5 flex items-center',
          expanded ? 'justify-between px-1' : 'flex-col gap-3',
        )}
      >
        <NavLink
          to="/app"
          end
          aria-label="FamilyLedger Home"
          className="min-w-0 transition-opacity hover:opacity-90"
        >
          {expanded ? (
            <FamilyLedgerLogo subtitle={householdName ?? 'Personal'} />
          ) : (
            <FamilyLedgerIcon className="size-8" />
          )}
        </NavLink>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-raised text-content-muted transition-colors hover:border-line-strong hover:text-content"
        >
          {expanded ? <ChevronLeft className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </button>
      </div>

      {/* Navigation items */}
      <nav
        className={cn(
          'flex flex-1 flex-col gap-1.5 overflow-y-auto py-1',
          !expanded && 'items-center',
        )}
      >
        {PRIMARY_NAV.map((item) => (
          <SidebarLink key={item.to} item={item} expanded={expanded} onNavigate={onNavigate} />
        ))}

        <div className={cn('my-2 h-px bg-line', expanded ? 'w-full' : 'w-7')} />

        {SECONDARY_NAV.map((item) => (
          <SidebarLink key={item.to} item={item} expanded={expanded} onNavigate={onNavigate} />
        ))}
      </nav>

      {/* Footer user + sign out */}
      <div
        className={cn(
          'border-t border-line pt-3',
          expanded ? 'flex items-center justify-between gap-2 px-1' : 'flex flex-col items-center gap-3',
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={displayName} src={profile?.avatar_url ?? null} size="sm" />
          {expanded ? (
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-content">{displayName}</p>
              <p className="truncate text-[10px] text-content-subtle">{email ?? 'Signed in'}</p>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          title="Sign out"
          aria-label="Sign out"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-content-muted transition-colors hover:bg-surface-hover hover:text-danger"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}
