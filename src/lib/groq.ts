export type AiChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const GROQ_MODELS = [
  'llama-3.1-8b-instant',
  'llama3-8b-8192',
  'gemma2-9b-it',
  'llama-3.3-70b-versatile',
];

/**
 * Sends a chat turn to Groq.
 *
 * Uses `/api/ai` in production (Vercel) so `GROQ_API_KEY` stays server-side,
 * and falls back to `VITE_GROQ_API_KEY` during local `npm run dev` when `/api/ai`
 * is unavailable. Automatically falls back across Groq models if one is unavailable.
 */
export async function askGroqAssistant({
  messages,
  contextSummary,
}: {
  messages: AiChatMessage[];
  contextSummary?: string;
}): Promise<string> {
  // 1. Try the serverless proxy first.
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, contextSummary }),
    });
    if (res.ok) {
      const data = (await res.json()) as { reply?: string };
      if (data.reply) return data.reply;
    } else if (res.status !== 404 && res.status !== 503) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `AI request failed (${res.status})`);
    }
  } catch (err) {
    if (!(err instanceof TypeError)) {
      if (err instanceof Error && !err.message.includes('404')) {
        throw err;
      }
    }
  }

  // 2. Local dev fallback using VITE_GROQ_API_KEY from `.env`.
  const clientKey = import.meta.env.VITE_GROQ_API_KEY as string | undefined;
  if (!clientKey?.trim()) {
    throw new Error(
      'Groq API key is not set yet. Add GROQ_API_KEY (or VITE_GROQ_API_KEY for local dev) in your .env file and Vercel environment variables.',
    );
  }

  const systemPrompt = [
    'You are FamilyLedger AI, a fast, helpful personal & family finance assistant.',
    'You can answer questions about the user’s FamilyLedger household data provided below AND general external finance, budgeting, tax, UPI, or saving questions.',
    'Be concise, practical, and format amounts in INR (₹) when referring to FamilyLedger data.',
    contextSummary ? `\nCurrent Household Snapshot:\n${contextSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  let lastError = 'Groq API error';
  for (const model of GROQ_MODELS) {
    const directRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${clientKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 700,
        messages: [{ role: 'system', content: systemPrompt }, ...messages.slice(-12)],
      }),
    });

    if (directRes.ok) {
      const data = (await directRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content ?? 'No response received.';
    }

    const errText = await directRes.text();
    lastError = errText || `Groq API error (${directRes.status})`;
    if (!lastError.includes('model_not_found') && directRes.status !== 404) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}
