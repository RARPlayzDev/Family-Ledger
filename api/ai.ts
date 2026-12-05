declare const process: { env: Record<string, string | undefined> };

const GROQ_MODELS = [
  'llama-3.1-8b-instant',
  'llama3-8b-8192',
  'gemma2-9b-it',
  'llama-3.3-70b-versatile',
];

/**
 * Vercel Serverless Function: POST /api/ai
 *
 * Proxies chat completions to Groq using the server-side `GROQ_API_KEY`
 * environment variable and automatically falls back across available Groq models.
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

    let lastError = 'Groq API error';

    for (const model of GROQ_MODELS) {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 700,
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
      if (!lastError.includes('model_not_found') && response.status !== 404) {
        return res.status(response.status).json({ error: lastError });
      }
    }

    return res.status(400).json({ error: lastError });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return res.status(500).json({ error: message });
  }
}
