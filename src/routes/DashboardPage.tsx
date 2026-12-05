import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertCircle, Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadingBlock } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/shared/page-header';
import { MonthPicker } from '@/components/shared/month-picker';
import { Money } from '@/components/shared/money';
import { CategoryIcon } from '@/components/shared/category-icon';
import { DailySpendChart } from '@/components/charts/DailySpendChart';
import { CategoryBarChart, CategoryLegend } from '@/components/charts/CategoryBarChart';
import { KpiRow } from '@/features/dashboard/KpiRow';
import { BudgetPulseCard } from '@/features/dashboard/BudgetPulseCard';
import { MemberSpendCard } from '@/features/dashboard/MemberSpendCard';
import { AllExpensesDonutCard } from '@/features/dashboard/AllExpensesDonutCard';
import { useExpenseComposer } from '@/features/expenses/use-expense-composer';
import { PAYMENT_METHOD_LABELS } from '@/domain/expenses';
import { useMonthlyInsights } from '@/hooks/use-analytics';
import { useHousehold } from '@/hooks/use-household';
import { useSession } from '@/hooks/use-session';
import {
  currentMonthKey,
  daysElapsedInMonth,
  daysInMonth,
  formatMonthLabel,
  relativeDayLabel,
  todayIsoInTimeZone,
} from '@/domain/dates';
import { projectMonthEndSpend } from '@/domain/budgets';
import { withCategoryShares } from '@/domain/analytics';
import { formatINR } from '@/domain/money';
import { errorMessage } from '@/lib/errors';
import type { ExpenseWithRelations } from '@/types/domain';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Household dashboard.
 *
 * Everything here is derived from the shared ledger for one month: totals, the
 * per-day trend, the category split, the per-member split, the budget pulse and
 * the latest activity. All aggregates come from PostgreSQL functions.
 */
export function DashboardPage() {
  const { householdId, householdName, isOwner, timezone } = useHousehold();
  const { displayName } = useSession();
  const composer = useExpenseComposer();
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const today = todayIsoInTimeZone(timezone);

  const insights = useMonthlyInsights(householdId, monthKey);
  const data = insights.data;

  const elapsed = daysElapsedInMonth(monthKey, today);
  const totalDays = daysInMonth(monthKey);
  const projected = data
    ? projectMonthEndSpend(data.totals.total_paise, elapsed, totalDays)
    : 0;

  const categoryShares = useMemo(
    () => withCategoryShares(data?.categoryTotals ?? []),
    [data?.categoryTotals],
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${greeting()}, ${displayName}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span>{householdName ?? 'Your household'}</span>
            <span className="text-content-subtle">·</span>
            <span>{formatMonthLabel(monthKey)}</span>
          </span>
        }
        actions={
          <>
            <MonthPicker value={monthKey} onChange={setMonthKey} />
            <Button onClick={() => composer.openCreate({ date: today })}>
              <Plus />
              <span className="hidden sm:inline">Add expense</span>
            </Button>
          </>
        }
      />

      {insights.isError ? (
        <Card className="border-danger/30 bg-danger/5 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="size-5 shrink-0 text-danger mt-0.5" />
            <div className="flex-1 leading-relaxed text-xs text-content-muted">
              {errorMessage(insights.error)}
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void insights.refetch()}
            >
              Retry
            </Button>
          </div>
        </Card>
      ) : null}

      {insights.isLoading || !data ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full" />
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <LoadingBlock label="Crunching the family ledger…" />
        </div>
      ) : (
        <>
          <KpiRow
            totals={data.totals}
            previousTotals={data.previousTotals}
            monthKey={monthKey}
            today={today}
          />

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Card className="glass-card animate-fade-in-up">
                <CardHeader>
                  <div className="flex flex-col gap-0.5">
                    <CardTitle>Daily spending</CardTitle>
                    <p className="text-xs text-content-muted">
                      Quiet days are plotted as zero, so gaps in spending stay visible.
                    </p>
                  </div>
                  <Badge tone="accent">
                    {data.totals.expense_count}{' '}
                    {data.totals.expense_count === 1 ? 'expense' : 'expenses'}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <DailySpendChart dailyTotals={data.dailyTotals} height={240} />
                </CardContent>
              </Card>

              <div className="grid gap-4 sm:grid-cols-2">
                <BudgetPulseCard
                  householdId={householdId}
                  monthKey={monthKey}
                  totalSpentPaise={data.totals.total_paise}
                  categoryTotals={data.categoryTotals}
                  isOwner={isOwner}
                  today={today}
                />
                <MemberSpendCard memberTotals={data.memberTotals} />
              </div>
            </div>

            <AllExpensesDonutCard
              totalPaise={data.totals.total_paise}
              categories={categoryShares}
              members={data.memberTotals}
            />
          </div>

          <Card className="glass-card animate-fade-in-up">
            <CardHeader>
              <CardTitle>Category breakdown</CardTitle>
              <Link to="/app/analytics" className="text-2xs text-accent hover:underline">
                Full analytics
              </Link>
            </CardHeader>
            <CardContent className="space-y-4">
              <CategoryBarChart categories={categoryShares.slice(0, 6)} />
              <CategoryLegend categories={categoryShares} limit={5} />
            </CardContent>
          </Card>


          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="glass-card animate-fade-in-up">
              <CardHeader>
                <CardTitle>Latest activity</CardTitle>
                <Link to="/app/transactions" className="text-2xs text-accent hover:underline">
                  Open ledger
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentExpenses.length === 0 ? (
                  <p className="py-6 text-center text-xs text-content-subtle">
                    Nothing recorded this month. Add the first expense to see it here.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.recentExpenses.map((expense: ExpenseWithRelations) => (
                      <li
                        key={expense.id}
                        onClick={() => composer.openEdit(expense)}
                        className="flex cursor-pointer items-center gap-3 rounded-xl px-1.5 py-2.5 transition-colors hover:bg-surface-hover first:pt-1.5 last:pb-1.5"
                      >
                        <CategoryIcon
                          name={expense.category?.icon}
                          color={expense.category?.color}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-content">
                            {expense.merchant?.trim() || expense.category?.name || 'Expense'}
                          </p>
                          <p className="truncate text-2xs text-content-subtle">
                            {relativeDayLabel(expense.expense_date)} ·{' '}
                            {expense.spender?.display_name ?? 'Member'}
                          </p>
                        </div>
                        <span className="hidden rounded-full border border-line bg-surface-raised px-2 py-0.5 text-[10px] font-medium text-content-muted sm:inline-block">
                          {PAYMENT_METHOD_LABELS[expense.payment_method]}
                        </span>
                        <Money
                          paise={expense.amount_paise}
                          className="shrink-0 text-xs font-semibold text-content sm:text-sm"
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-col gap-0.5">
                  <CardTitle>Biggest expenses</CardTitle>
                  <p className="text-xs text-content-muted">
                    Ranked by amount in {formatMonthLabel(monthKey, 'MMMM')}.
                  </p>
                </div>
              </CardHeader>
              <CardContent>
                {data.topExpenses.length === 0 ? (
                  <p className="py-6 text-center text-xs text-content-subtle">
                    No expenses recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {data.topExpenses.map((expense: ExpenseWithRelations) => (
                      <li
                        key={expense.id}
                        className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <CategoryIcon
                          name={expense.category?.icon}
                          color={expense.category?.color}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-content">
                            {expense.merchant?.trim() || expense.category?.name || 'Expense'}
                          </p>
                          <p className="text-2xs text-content-subtle">
                            {relativeDayLabel(expense.expense_date)} ·{' '}
                            {expense.spender?.display_name ?? 'Member'}
                          </p>
                        </div>
                        <Money paise={expense.amount_paise} className="text-xs font-semibold" />
                      </li>
                    ))}
                  </ul>
                )}
                <Button variant="ghost" size="sm" asChild className="mt-3 w-full">
                  <Link to="/app/transactions">
                    See every expense
                    <ArrowRight />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          {data.totals.expense_count === 0 ? (
            <Card className="border-accent/20 bg-accent/5">
              <CardContent className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                <Sparkles className="size-5 text-accent" />
                <p className="text-xs text-content-muted max-w-xs">
                  {formatMonthLabel(monthKey)} has no expenses yet. Adding one
                  keeps the shared household ledger and budget tracking accurate.
                </p>
                <Button
                  size="sm"
                  onClick={() => composer.openCreate({ date: today })}
                >
                  <Plus className="size-3.5" />
                  Add expense
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <p className="text-[10px] text-content-subtle leading-relaxed">
              Month total{' '}
              <span className="font-medium text-content">
                {formatINR(data.totals.total_paise)}
              </span>{' '}
              versus{' '}
              <span className="font-medium text-content-muted">
                {formatINR(data.previousTotals.total_paise)}
              </span>{' '}
              in the previous month. Average expense{' '}
              <span className="font-medium text-content-muted">
                {formatINR(data.totals.average_expense_paise, { decimals: 0 })}
              </span>
              .
            </p>
            {projected > 0 ? (
              <p className="text-[10px] text-content-subtle leading-relaxed">
                Projected to spend{' '}
                <span className="font-medium text-content">{formatINR(projected)}</span>{' '}
                by month-end ({elapsed} of {totalDays} days).
              </p>
            ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}

