declare const process: { env: Record<string, string | undefined> };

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
 * Vercel Serverless Function: POST /api/ai
 *
 * Proxies chat completions to Groq using the server-side `GROQ_API_KEY`
 * environment variable and dynamically discovers active Groq chat models.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'GROQ_API_KEY is not configured on the server.',
    });
  }

  try {
    const { messages, contextSummary } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required' });
    }

    const systemPrompt = [
      'You are FamilyLedger AI, a fast, helpful personal & family finance assistant.',
      'You can answer questions about the user’s FamilyLedger household data provided below AND general external finance, budgeting, tax, UPI, or saving questions.',
      'Be concise, practical, and format amounts in INR (₹) when referring to FamilyLedger data.',
      contextSummary ? `\nCurrent Household Snapshot:\n${contextSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const models = await resolveActiveGroqModels(apiKey);
    let lastError = 'Groq API error';

    for (const model of models.slice(0, 5)) {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 2048,
          messages: [{ role: 'system', content: systemPrompt }, ...messages.slice(-12)],
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const reply = data?.choices?.[0]?.message?.content ?? 'No response received.';
        return res.status(200).json({ reply, model });
      }

      const text = await response.text();
      lastError = text || `Groq API error (${response.status})`;
      const isModelIssue =
        lastError.includes('model_not_found') ||
        lastError.includes('model_decommissioned') ||
        response.status === 404;
      if (!isModelIssue) {
        return res.status(response.status).json({ error: lastError });
      }
    }

    return res.status(400).json({ error: lastError });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return res.status(500).json({ error: message });
  }
}
