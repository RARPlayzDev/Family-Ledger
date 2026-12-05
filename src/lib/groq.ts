export type AiChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const PREFERRED_MODELS = [
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-20b',
  'qwen/qwen3-32b',
];

async function resolveActiveGroqModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return PREFERRED_MODELS;
    const json = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
    const available = (json.data ?? [])
      .filter((m) => m.id && m.active !== false)
      .map((m) => m.id as string)
      .filter(
        (id) =>
          !id.includes('whisper') &&
          !id.includes('guard') &&
          !id.includes('tts') &&
          !id.includes('safeguard'),
      );
    if (available.length === 0) return PREFERRED_MODELS;

    const ordered: string[] = [];
    for (const pref of PREFERRED_MODELS) {
      if (available.includes(pref)) ordered.push(pref);
    }
    for (const id of available) {
      if (!ordered.includes(id)) ordered.push(id);
    }
    return ordered;
  } catch {
    return PREFERRED_MODELS;
  }
}

/**
 * Sends a chat turn to Groq.
 *
 * Uses `/api/ai` in production (Vercel) so `GROQ_API_KEY` stays server-side,
 * and falls back to `VITE_GROQ_API_KEY` during local `npm run dev` when `/api/ai`
 * is unavailable. Automatically resolves active Groq models for your key.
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

  const trimmedKey = clientKey.trim();
  const systemPrompt = [
    'You are FamilyLedger AI, a fast, helpful personal & family finance assistant.',
    'You can answer questions about the user’s FamilyLedger household data provided below AND general external finance, budgeting, tax, UPI, or saving questions.',
    'Be concise, practical, and format amounts in INR (₹) when referring to FamilyLedger data.',
    contextSummary ? `\nCurrent Household Snapshot:\n${contextSummary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const models = await resolveActiveGroqModels(trimmedKey);
  let lastError = 'Groq API error';

  for (const model of models.slice(0, 5)) {
    const directRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${trimmedKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 2048,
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
    const isModelIssue =
      lastError.includes('model_not_found') ||
      lastError.includes('model_decommissioned') ||
      directRes.status === 404;
    if (!isModelIssue) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}
