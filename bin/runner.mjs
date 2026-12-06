#!/usr/bin/env node
// Optional always-on loop:  npm run run
// Long-polls Telegram (outbound HTTPS only), drafts due check-ins, and, only if auto-reply
// is opted in, sends model-written replies. It opens no port and serves nothing. Without
// SITELESS_TELEGRAM_SEND=live every send is a dry run. Without this loop, Grok Bot (or a
// routine) calls agent_tick whenever it wants.
import { createApp, defaultDbPath } from '../src/app.mjs';
import { autoreplyStatus } from '../src/llm.mjs';

const { registry } = createApp();
const ctx = registry.createContext({ dbPath: defaultDbPath() });
const log = (m) => process.stderr.write(`${new Date().toISOString()} ${m}\n`);
let stop = false;
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop = true; });

if (!process.env.TELEGRAM_BOT_TOKEN) { log('TELEGRAM_BOT_TOKEN is not set: nothing to poll. Exiting.'); process.exit(1); }
log(`siteless-agent runner (no network listener). telegram=${process.env.SITELESS_TELEGRAM_SEND === 'live' ? 'live' : 'dry-run'} autoreply=${autoreplyStatus(process.env).enabled ? 'on' : 'off'}`);

let backoff = 1000;
while (!stop) {
  try {
    const p = await registry.runCommand(ctx, 'agent_poll', { timeout_sec: 25 });
    const c = await registry.runCommand(ctx, 'agent_run_checkins', {});
    if (autoreplyStatus(process.env).enabled) await registry.runCommand(ctx, 'agent_autoreply_run', {});
    if (p.received || c.drafted.length) log(`received=${p.received} stored=${p.stored} checkins=${c.drafted.length}`);
    backoff = 1000;
  } catch (e) {
    log(`error: ${e.message}`);
    await new Promise((r) => setTimeout(r, backoff));
    backoff = Math.min(backoff * 2, 60_000);
  }
}
log('stopped');
