import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CategoryIcon } from '@/components/shared/category-icon';
import { Avatar } from '@/components/ui/avatar';
import { Money } from '@/components/shared/money';
import { formatINR } from '@/domain/money';
import type { withCategoryShares } from '@/domain/analytics';
import type { MemberTotal } from '@/types/domain';
import { cn } from '@/lib/utils';

type CategoryShareItem = ReturnType<typeof withCategoryShares>[number];

const RING_PALETTE = ['#8B5CF6', '#38BDF8', '#6366F1', '#EC4899', '#A855F7', '#F59E0B'];

/**
 * Reference-inspired "All Expenses" donut card with Category / Member switcher.
 */
export function AllExpensesDonutCard({
  totalPaise,
  categories,
  members,
}: {
  totalPaise: number;
  categories: CategoryShareItem[];
  members: MemberTotal[];
}) {
  const [tab, setTab] = useState<'category' | 'member'>('category');

  const memberShares = useMemo(() => {
    const sum = members.reduce((acc, m) => acc + m.total_paise, 0);
    return members.map((m, idx) => ({
      id: m.user_id,
      name: m.display_name,
      avatarUrl: m.avatar_url,
      total_paise: m.total_paise,
      count: m.expense_count,
      share: sum > 0 ? Math.round((m.total_paise / sum) * 100) : 0,
      color: RING_PALETTE[idx % RING_PALETTE.length],
    }));
  }, [members]);

  const chartData = useMemo(() => {
    if (tab === 'category') {
      const active = categories.filter((c) => c.total_paise > 0).slice(0, 6);
      return active.length > 0
        ? active.map((c, idx) => ({
            name: c.category_name,
            value: c.total_paise,
            color: c.category_color || RING_PALETTE[idx % RING_PALETTE.length],
          }))
        : [{ name: 'Empty', value: 1, color: '#1E222D' }];
    }
    const active = memberShares.filter((m) => m.total_paise > 0).slice(0, 6);
    return active.length > 0
      ? active.map((m) => ({ name: m.name, value: m.total_paise, color: m.color }))
      : [{ name: 'Empty', value: 1, color: '#1E222D' }];
  }, [tab, categories, memberShares]);

  return (
    <Card className="glass-card flex flex-col animate-fade-in-up">
      <CardHeader className="pb-1">
        <CardTitle>All Expenses</CardTitle>
        <Link
          to="/app/analytics"
          className="inline-flex items-center gap-0.5 text-xs font-medium text-content-muted transition-colors hover:text-accent"
        >
          Show more <ChevronRight className="size-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4 pt-2">
        {/* Donut ring with centered total */}
        <div className="relative mx-auto h-44 w-44">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={74}
                paddingAngle={chartData.length > 1 ? 3 : 0}
                stroke="none"
                cornerRadius={6}
              >
                {chartData.map((entry, idx) => (
                  <Cell key={`${entry.name}-${idx}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="num text-lg font-bold tracking-tight text-content">
              {formatINR(totalPaise, { decimals: 0 })}
            </span>
            <span className="text-[10px] text-content-subtle">Total this month</span>
          </div>
        </div>

        {/* Category / Member pill toggle */}
        <div className="grid grid-cols-2 rounded-xl border border-line bg-surface-sunken p-1">
          <button
            type="button"
            onClick={() => setTab('category')}
            className={cn(
              'rounded-lg py-1.5 text-xs font-medium transition-all',
              tab === 'category'
                ? 'bg-surface-raised text-content shadow-soft'
                : 'text-content-muted hover:text-content',
            )}
          >
            Category
          </button>
          <button
            type="button"
            onClick={() => setTab('member')}
            className={cn(
              'rounded-lg py-1.5 text-xs font-medium transition-all',
              tab === 'member'
                ? 'bg-surface-raised text-content shadow-soft'
                : 'text-content-muted hover:text-content',
            )}
          >
            Member
          </button>
        </div>

        {/* Breakdown rows */}
        <div className="space-y-2.5">
          {tab === 'category' ? (
            categories.length === 0 ? (
              <p className="py-4 text-center text-xs text-content-subtle">
                No expenses recorded this month.
              </p>
            ) : (
              categories.slice(0, 4).map((cat) => (
                <div key={cat.category_id ?? cat.category_name} className="flex items-center gap-3">
                  <CategoryIcon name={cat.category_icon} color={cat.category_color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-content">
                      {cat.category_name}
                    </p>
                    <p className="text-[11px] text-content-subtle">
                      {cat.expense_count} {cat.expense_count === 1 ? 'transaction' : 'transactions'}
                    </p>
                  </div>
                  <div className="text-right">
                    <Money paise={cat.total_paise} className="block text-xs font-semibold" />
                    <span className="num text-[11px] text-content-subtle">
                      {Math.round(cat.share_percent ?? 0)}%
                    </span>
                  </div>
                </div>
              ))
            )
          ) : memberShares.length === 0 ? (
            <p className="py-4 text-center text-xs text-content-subtle">
              No member spending yet.
            </p>
          ) : (
            memberShares.slice(0, 4).map((m) => (
              <div key={m.id} className="flex items-center gap-3">
                <Avatar name={m.name} src={m.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-content">{m.name}</p>
                  <p className="text-[11px] text-content-subtle">
                    {m.count} {m.count === 1 ? 'transaction' : 'transactions'}
                  </p>
                </div>
                <div className="text-right">
                  <Money paise={m.total_paise} className="block text-xs font-semibold" />
                  <span className="num text-[11px] text-content-subtle">{m.share}%</span>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
