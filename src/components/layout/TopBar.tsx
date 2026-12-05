import { Link } from 'react-router-dom';
import { LogOut, Plus, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FamilyLedgerLogo } from '@/components/brand/FamilyLedgerLogo';
import { HouseholdSwitcher } from '@/components/layout/HouseholdSwitcher';
import { useSession } from '@/hooks/use-session';
import { useHousehold } from '@/hooks/use-household';
import { useExpenseComposer } from '@/features/expenses/use-expense-composer';
import { initialsFromName } from '@/services/auth.service';

/**
 * Sticky top bar: mobile Z-logo beside FamilyLedger, household switcher,
 * quick-add expense, and account menu.
 */
export function TopBar() {
  const { displayName, email, profile, signOut } = useSession();
  const { hasHousehold } = useHousehold();
  const composer = useExpenseComposer();

  return (
    <header
      className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/65"
      aria-label="Primary"
    >
      <div className="flex min-h-[56px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 lg:px-8">
        <Link to="/app" className="shrink-0 lg:hidden">
          <FamilyLedgerLogo compact />
        </Link>

        <div className="hidden lg:block">
          <HouseholdSwitcher />
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2">
          <div className="min-w-0 max-w-[128px] overflow-hidden sm:max-w-[200px] lg:hidden">
            <HouseholdSwitcher />
          </div>

          {hasHousehold ? (
            <>
              <Button
                size="sm"
                className="hidden shrink-0 sm:inline-flex"
                onClick={() => composer.openCreate()}
              >
                <Plus className="size-3.5" />
                <span>Add expense</span>
              </Button>
              <Button
                size="icon-sm"
                className="shrink-0 sm:hidden"
                aria-label="Add expense"
                onClick={() => composer.openCreate()}
              >
                <Plus className="size-3.5" />
              </Button>
            </>
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Account menu"
                className="flex min-touch shrink-0 items-center justify-center rounded-full p-0.5 transition-opacity hover:opacity-90 active:opacity-80"
              >
                <Avatar
                  name={displayName}
                  src={profile?.avatar_url ?? null}
                  size="md"
                  className="hidden lg:flex"
                />
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-raised text-[11px] font-semibold text-content lg:hidden">
                  {initialsFromName(displayName)}
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 popover">
              <DropdownMenuLabel className="text-content-muted">Account</DropdownMenuLabel>
              <div className="px-3 pb-2">
                <p className="truncate text-sm text-content">{displayName}</p>
                <p className="truncate text-[10px] text-content-subtle">{email ?? ''}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/app/settings">
                  <Settings className="mr-2 size-3.5" />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem tone="danger" onSelect={() => void signOut()}>
                <LogOut className="mr-2 size-3.5" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
