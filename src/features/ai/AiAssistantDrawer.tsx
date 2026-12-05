import { useMemo, useRef, useState } from 'react';
import { Send, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { askGroqAssistant, type AiChatMessage } from '@/lib/groq';
import { useHousehold } from '@/hooks/use-household';
import { useMonthlyInsights } from '@/hooks/use-analytics';
import { currentMonthKey, formatMonthLabel } from '@/domain/dates';
import { formatINR } from '@/domain/money';
import { cn } from '@/lib/utils';

const QUICK_PROMPTS = [
  'Where did we spend the most this month?',
  'Compare this month with last month',
  'Who spent how much in our family?',
  'Give me 3 practical tips to save ₹5,000/month',
];

/**
 * Slide-over Groq AI Assistant drawer with live FamilyLedger household context
 * + general financial Q&A.
 */
export function AiAssistantDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { householdId, householdName } = useHousehold();
  const monthKey = currentMonthKey();
  const insights = useMonthlyInsights(householdId, monthKey);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const contextSummary = useMemo(() => {
    const d = insights.data;
    if (!d) return `Household: ${householdName ?? 'Personal'}, Month: ${formatMonthLabel(monthKey)}`;
    const topCats = d.categoryTotals
      .slice(0, 6)
      .map((c) => `${c.category_name}: ${formatINR(c.total_paise)} (${c.expense_count} txns)`)
      .join('; ');
    const members = d.memberTotals
      .map((m) => `${m.display_name}: ${formatINR(m.total_paise)}`)
      .join('; ');
    const recent = d.recentExpenses
      .slice(0, 8)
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

  if (!open) return null;

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: AiChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const reply = await askGroqAssistant({
        messages: nextMessages,
        contextSummary,
      });
      setMessages([...nextMessages, { role: 'assistant', content: reply }]);
      setTimeout(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      }, 40);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach Groq AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in-up">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        aria-label="FamilyLedger AI Assistant"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-line-strong bg-canvas shadow-pop"
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-line bg-surface/80 px-4 py-3.5 backdrop-blur-md">
          <img
            src="/images/ai-orb.jpg"
            alt="FamilyLedger AI"
            className="size-9 rounded-full border border-violet-500/40 object-cover animate-glow-pulse"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-content">FamilyLedger AI</h2>
              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                Groq
              </span>
            </div>
            <p className="truncate text-[11px] text-content-subtle">
              Ask about your ledger or any finance topic
            </p>
          </div>
          {messages.length > 0 ? (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Clear chat"
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          ) : null}
          <Button size="icon-sm" variant="ghost" aria-label="Close AI Assistant" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Messages */}
        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="rounded-2xl border border-line bg-surface p-4 text-center">
                <Sparkles className="mx-auto mb-2 size-5 text-violet-400" />
                <p className="text-sm font-medium text-content">
                  Instant answers on your spending
                </p>
                <p className="mt-1 text-xs text-content-muted">
                  Powered by Groq Llama 3.3. Ask about this month&apos;s categories, member splits,
                  or external budgeting advice.
                </p>
              </div>
              <div className="space-y-2">
                <p className="label-caps px-1">Try asking</p>
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="block w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left text-xs text-content-muted transition-all hover:border-violet-500/40 hover:bg-surface-hover hover:text-content"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  'max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap',
                  msg.role === 'user'
                    ? 'ml-auto bg-violet-600 text-white'
                    : 'mr-auto border border-line bg-surface text-content',
                )}
              >
                {msg.content}
              </div>
            ))
          )}

          {loading ? (
            <div className="mr-auto inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs text-content-muted">
              <span className="size-2 rounded-full bg-violet-400 animate-ping" />
              Thinking with Groq…
            </div>
          ) : null}

          {error ? (
            <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
              {error}
            </div>
          ) : null}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-line bg-surface/80 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about your expenses…"
              disabled={loading}
              className="flex-1"
            />
            <Button type="submit" size="icon" disabled={loading || !input.trim()} aria-label="Send">
              <Send className="size-4" />
            </Button>
          </div>
        </form>
      </aside>
    </div>
  );
}
