// Telegram Bot API over outbound HTTPS only (long polling, never a webhook).
// The bot token is read from the environment at call time, is never stored and
// never appears in a result, an error, or the action log.
const API = 'https://api.telegram.org';

export function telegramStatus(env) {
  const token = Boolean(env.TELEGRAM_BOT_TOKEN);
  const send = env.SITELESS_TELEGRAM_SEND === 'live';
  return {
    mode: token && send ? 'live' : 'dry-run',
    tokenSet: token,
    sendLive: send,
    note: token && send ? 'Approved messages are really sent to Telegram.' : 'Dry run: nothing is sent to Telegram. Live sending needs TELEGRAM_BOT_TOKEN and SITELESS_TELEGRAM_SEND=live.',
  };
}

function scrub(text, env) {
  let s = String(text);
  const t = env.TELEGRAM_BOT_TOKEN;
  if (t) s = s.split(t).join('[token]');
  return s.replace(/bot\d{5,}:[A-Za-z0-9_-]{20,}/g, 'bot[token]');
}

/** One Bot API call. Throws a short error with the token removed. */
export async function tgCall({ env, fetch, method, body = {}, timeoutMs = 20_000 }) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not set');
  if (!/^[A-Za-z]+$/.test(method)) throw new Error('bad Telegram method');
  let res;
  try {
    res = await fetch(`${API}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new Error(`telegram ${method}: network error: ${scrub(e.message, env)}`);
  }
  let json = {};
  try { json = await res.json(); } catch { /* not JSON */ }
  if (!res.ok || json.ok === false) {
    const err = new Error(`telegram ${method}: ${json.error_code || res.status} ${scrub(json.description || 'request failed', env)}`);
    err.code = json.error_code || res.status;
    err.retryAfter = json.parameters?.retry_after;
    throw err;
  }
  return json.result;
}

export const TELEGRAM_MAX = 4096;

/** Publisher for the siteless approval queue. Only ever called from queue approval. */
export const telegramPublisher = {
  id: 'telegram',
  description: 'Telegram sendMessage over HTTPS. Dry-run unless TELEGRAM_BOT_TOKEN is set and SITELESS_TELEGRAM_SEND=live.',
  kinds: ['post'],
  maxLength: { post: TELEGRAM_MAX },
  length: (t) => [...String(t)].length,
  status: (env) => telegramStatus(env),
  async publish(item, { env, fetch }) {
    const chatId = String(item.to_handle || '');
    if (!/^\d{1,20}$/.test(chatId)) throw new Error('telegram drafts need a numeric private chat id in "to"');
    const request = { method: 'sendMessage', chat_id: chatId, text: item.text };
    const st = telegramStatus(env);
    if (st.mode !== 'live') return { dryRun: true, request, status: st };
    const r = await tgCall({ env, fetch, method: 'sendMessage', body: { chat_id: chatId, text: item.text, disable_web_page_preview: true } });
    return { dryRun: false, request, externalId: String(r.message_id), url: null, status: 'sent' };
  },
};
