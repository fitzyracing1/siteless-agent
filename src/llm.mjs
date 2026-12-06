// OPT-IN auto-reply brain: any OpenAI-compatible chat-completions endpoint (xAI by default).
// Off unless SITELESS_AUTOREPLY=on AND SITELESS_LLM_API_KEY and SITELESS_LLM_MODEL are set.
// The model gets no tools and sees only one user's own conversation.
const DEFAULT_BASE = 'https://api.x.ai/v1';

export function autoreplyStatus(env) {
  const on = env.SITELESS_AUTOREPLY === 'on';
  const ready = on && Boolean(env.SITELESS_LLM_API_KEY) && Boolean(env.SITELESS_LLM_MODEL);
  return {
    enabled: ready,
    optIn: on,
    keySet: Boolean(env.SITELESS_LLM_API_KEY),
    model: env.SITELESS_LLM_MODEL || null,
    baseUrl: baseUrl(env),
    note: ready ? 'Auto-reply is ON: the model writes and sends replies without a per-message review.' : 'Auto-reply is off. Grok Bot writes the replies (the default).',
  };
}

export function baseUrl(env) {
  const b = String(env.SITELESS_LLM_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');
  if (!/^https:\/\//.test(b) && !/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(b)) throw new Error('SITELESS_LLM_BASE_URL must be https:// (or http://localhost)');
  return b;
}

export async function chatComplete({ env, fetch, messages, maxTokens = 300 }) {
  const key = env.SITELESS_LLM_API_KEY;
  const model = env.SITELESS_LLM_MODEL;
  if (!key || !model) throw new Error('SITELESS_LLM_API_KEY and SITELESS_LLM_MODEL are required for auto-reply');
  let res;
  try {
    res = await fetch(`${baseUrl(env)}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0.8 }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (e) {
    throw new Error(`llm: network error: ${String(e.message).split(key).join('[key]')}`);
  }
  let json = {};
  try { json = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) throw new Error(`llm: ${res.status} ${String(json.error?.message || 'request failed').split(key).join('[key]').slice(0, 200)}`);
  const text = json.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('llm: empty reply');
  return text.trim();
}
