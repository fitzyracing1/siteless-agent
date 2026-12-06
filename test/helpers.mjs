import { createApp } from '../src/app.mjs';

export const T0 = Date.parse('2026-12-06T10:00:00Z');

/** In-memory context: network disabled, controllable clock, optional fakes passed through to ctx. */
export function testCtx({ env = {}, fetch, start = T0, ...extra } = {}) {
  const { registry } = createApp();
  let t = start;
  const ctx = registry.createContext({ dbPath: ':memory:', env, fetch: fetch || (async () => { throw new Error('network disabled in tests'); }), now: () => (t += 1000), ...extra });
  ctx.advance = (ms) => { t += ms; };
  const run = (name, args) => registry.runCommand(ctx, name, args);
  return { ctx, run, registry };
}

export function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    for (const [match, resp] of routes) {
      if (String(url).includes(match)) {
        const r = typeof resp === 'function' ? resp() : resp;
        if (r instanceof Error) throw r;
        return { ok: r.status < 400, status: r.status, json: async () => r.json ?? {}, text: async () => r.text ?? '' };
      }
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  };
  fn.calls = calls;
  return fn;
}

export function fakeRunner(reply = { code: 0, stdout: 'ok\n', stderr: '' }) {
  const calls = [];
  const fn = async (p) => { calls.push(p); return typeof reply === 'function' ? reply(p) : reply; };
  fn.calls = calls;
  return fn;
}

export const TOKEN = '111111:FAKE_TOKEN_FOR_TESTS_ONLY_0000000000';
export const LIVE_ENV = { TELEGRAM_BOT_TOKEN: TOKEN, SITELESS_TELEGRAM_SEND: 'live' };

/** A fake Telegram Bot API (and optional LLM). Records every call; nothing touches the network. */
export function fakeTelegram({ llm } = {}) {
  const state = { updates: [], calls: [], sent: [], webhook: '', nextId: 1000, llmCalls: [], llmFail: false, getUpdatesStatus: 200 };
  const resp = (status, json) => ({ ok: status < 400, status, json: async () => json, text: async () => JSON.stringify(json) });
  const fn = async (url, init = {}) => {
    url = String(url);
    const body = init.body ? JSON.parse(init.body) : {};
    if (url.includes('/chat/completions')) {
      state.llmCalls.push({ url, body, headers: init.headers });
      if (state.llmFail) return resp(500, { error: { message: `boom with key ${init.headers.authorization}` } });
      return resp(200, { choices: [{ message: { content: llm || 'That sounds like a lot. What part of it stayed with you?' } }] });
    }
    const m = /api\.telegram\.org\/bot([^/]+)\/(\w+)/.exec(url);
    if (!m) return resp(404, {});
    const method = m[2];
    state.calls.push({ method, body, token: m[1] });
    if (method === 'getUpdates') {
      if (state.getUpdatesStatus === 409) return resp(409, { ok: false, error_code: 409, description: `Conflict: can't use getUpdates method while webhook is active; use deleteWebhook (bot${m[1]})` });
      const off = body.offset || 0;
      const out = state.updates.filter((u) => u.update_id >= off);
      return resp(200, { ok: true, result: out });
    }
    if (method === 'sendMessage') {
      if (state.blocked?.has(String(body.chat_id))) return resp(403, { ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' });
      state.sent.push({ chat_id: String(body.chat_id), text: body.text });
      return resp(200, { ok: true, result: { message_id: state.nextId++ } });
    }
    if (method === 'getMe') return resp(200, { ok: true, result: { id: 42, username: 'siteless_test_bot' } });
    if (method === 'getWebhookInfo') return resp(200, { ok: true, result: { url: state.webhook, pending_update_count: 3 } });
    if (method === 'deleteWebhook') { state.webhook = ''; return resp(200, { ok: true, result: true }); }
    return resp(404, { ok: false, description: 'unknown' });
  };
  fn.state = state;
  fn.calls = state.calls;
  let uid = 1;
  fn.say = (chatId, text, extra = {}) => {
    state.updates.push({ update_id: uid++, message: { message_id: uid + 500, chat: { id: chatId, type: 'private' }, from: { id: chatId, is_bot: false, first_name: extra.first_name ?? 'Sam', username: extra.username }, text, ...extra.msg } });
  };
  fn.clear = () => { state.updates = []; };
  return fn;
}
