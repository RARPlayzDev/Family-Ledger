/**
 * Vercel Serverless Function: POST /api/ai
 *
 * Proxies chat completions to Groq using the server-side `GROQ_API_KEY`
 * environment variable so the key stays out of the browser bundle in production.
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

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.4,
        max_tokens: 700,
        messages: [{ role: 'system', content: systemPrompt }, ...messages.slice(-12)],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(response.status).json({ error: text || 'Groq API error' });
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content ?? 'No response received.';
    return res.status(200).json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return res.status(500).json({ error: message });
  }
}
