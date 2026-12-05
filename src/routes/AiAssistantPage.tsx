import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Send, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MarkdownMessage } from '@/components/shared/MarkdownMessage';
import { askGroqAssistant, type AiChatMessage } from '@/lib/groq';
import { useHousehold } from '@/hooks/use-household';
import { useMonthlyInsights } from '@/hooks/use-analytics';
import { currentMonthKey, formatMonthLabel } from '@/domain/dates';
import { formatINR } from '@/domain/money';
import { cn } from '@/lib/utils';

const QUICK_PROMPTS = [
  {
    title: 'Top spending categories',
    prompt: 'Where did we spend the most this month and what stands out?',
  },
  {
    title: 'Month-over-month check',
    prompt: 'Compare this month’s spending with last month in detail.',
  },
  {
    title: 'Family member breakdown',
    prompt: 'How much did each family member spend this month?',
  },
  {
    title: 'External finance advice',
    prompt: 'Give me 4 practical ways an Indian household can save ₹5,000 more per month.',
  },
];

/**
 * Dedicated full-page Groq AI Assistant (`/app/assistant`).
 */
export function AiAssistantPage() {
  const { householdId, householdName } = useHousehold();
  const monthKey = currentMonthKey();
  const insights = useMonthlyInsights(householdId, monthKey);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const contextSummary = useMemo(() => {
    const d = insights.data;
    if (!d) return `Household: ${householdName ?? 'Personal'}, Month: ${formatMonthLabel(monthKey)}`;
    const topCats = d.categoryTotals
      .slice(0, 8)
      .map((c) => `${c.category_name}: ${formatINR(c.total_paise)} (${c.expense_count} txns)`)
      .join('; ');
    const members = d.memberTotals
      .map((m) => `${m.display_name}: ${formatINR(m.total_paise)}`)
      .join('; ');
    const recent = d.recentExpenses
      .slice(0, 12)
      .map(
        (e) =>
          `${e.expense_date} | ${e.merchant || e.category?.name || 'Expense'} | ${formatINR(e.amount_paise)} | ${e.payment_method}`,
      )
      .join('\n');

    return [
      `Household: ${householdName ?? 'FamilyLedger'} | Month: ${formatMonthLabel(monthKey)}`,
      `Total spent: ${formatINR(d.totals.total_paise)} across ${d.totals.expense_count} expenses`,
      `Previous month total: ${formatINR(d.previousTotals.total_paise)}`,
      topCats ? `Categories: ${topCats}` : '',
      members ? `Members: ${members}` : '',
      recent ? `Recent expenses:\n${recent}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [insights.data, householdName, monthKey]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: AiChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setLoading(true);

    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 20);

    try {
      const reply = await askGroqAssistant({
        messages: nextMessages,
        contextSummary,
      });
      setMessages([...nextMessages, { role: 'assistant', content: reply }]);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      }, 40);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach Groq AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (content: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Ignore clipboard permission errors in restricted WebViews.
    }
  };

  return (
    <div className="flex h-[calc(100dvh-11.5rem-env(safe-area-inset-bottom))] min-h-[460px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-panel lg:h-[calc(100dvh-7.5rem)]">
      {/* Top header */}
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-raised/70 px-4 py-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src="/images/ai-orb.jpg"
            alt="FamilyLedger AI"
            className="size-10 shrink-0 rounded-full border border-accent/40 object-cover animate-glow-pulse"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-content sm:text-base">
                FamilyLedger AI
              </h1>
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                Groq AI
              </span>
            </div>
            <p className="truncate text-xs text-content-subtle">
              Connected to {householdName ?? 'your ledger'} ·{' '}
              {insights.data ? formatINR(insights.data.totals.total_paise, { decimals: 0 }) : '…'}{' '}
              in {formatMonthLabel(monthKey, 'MMM yyyy')}
            </p>
          </div>
        </div>

        {messages.length > 0 ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setMessages([]);
              setError(null);
            }}
          >
            <Trash2 className="size-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </Button>
        ) : null}
      </div>

      {/* Chat scroll area */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-6 text-center animate-fade-in-up">
            <img
              src="/images/ai-orb.jpg"
              alt=""
              className="mb-4 size-16 rounded-full border border-accent/30 object-cover shadow-pop"
            />
            <h2 className="text-lg font-semibold text-content sm:text-xl">
              Ask anything about your money
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-content-muted sm:text-sm">
              I can analyze your FamilyLedger expenses, budgets, and member splits — or answer
              general budgeting, tax, and saving questions.
            </p>

            <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
              {QUICK_PROMPTS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => void sendMessage(item.prompt)}
                  className="glass-card p-3.5 text-left transition-all hover:border-accent/50"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-content">
                    <Sparkles className="size-3.5 text-accent" />
                    {item.title}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-content-muted">
                    {item.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  'flex gap-3 animate-fade-in-up',
                  msg.role === 'user' ? 'justify-end' : 'justify-start',
                )}
              >
                {msg.role === 'assistant' ? (
                  <img
                    src="/images/ai-orb.jpg"
                    alt=""
                    className="mt-1 size-7 shrink-0 rounded-full border border-accent/30 object-cover"
                  />
                ) : null}

                <div
                  className={cn(
                    'group relative max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:max-w-[85%] sm:text-sm',
                    msg.role === 'user'
                      ? 'bg-accent text-accent-ink shadow-soft whitespace-pre-wrap'
                      : 'border border-line bg-surface-raised text-content',
                  )}
                >
                  {msg.role === 'assistant' ? (
                    <MarkdownMessage content={msg.content} />
                  ) : (
                    msg.content
                  )}
                  {msg.role === 'assistant' ? (
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.content, idx)}
                      aria-label="Copy response"
                      className="mt-2 flex items-center gap-1 text-[11px] text-content-subtle transition-colors hover:text-content"
                    >
                      {copiedIndex === idx ? (
                        <>
                          <Check className="size-3 text-accent" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" /> Copy
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}

            {loading ? (
              <div className="flex items-center gap-3">
                <img
                  src="/images/ai-orb.jpg"
                  alt=""
                  className="size-7 shrink-0 rounded-full border border-accent/30 object-cover"
                />
                <div className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface-raised px-4 py-2.5 text-xs text-content-muted">
                  <span className="size-2 rounded-full bg-accent animate-ping" />
                  Thinking with Groq…
                </div>
              </div>
            ) : null}
          </div>
        )}

        {error ? (
          <div className="mx-auto max-w-3xl rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
            {error}
          </div>
        ) : null}
      </div>

      {/* Input composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="border-t border-line bg-surface-raised/70 p-3 sm:px-6"
      >
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your family expenses or any finance topic…"
            disabled={loading}
            className="flex-1 bg-canvas"
          />
          <Button type="submit" disabled={loading || !input.trim()} aria-label="Send message">
            <Send className="size-4" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
