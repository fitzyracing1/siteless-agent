# Security model

siteless-agent has **no website, no admin panel and no network listener**.
It is driven through an MCP host (Grok Bot) or the CLI on the machine where it
runs, and anything public goes out only through the outbox after the owner
approves that exact item.

## What the no-site design removes

| Removed | Why |
|---|---|
| Web attacks (XSS, CSRF, session theft, admin brute force) | No HTML is served; there are no logins. |
| Exposed ports, web-framework RCE, DDoS on the app | The MCP server only talks over stdin/stdout. `test/safety.test.mjs` and `test/safety-extra.test.mjs` fail the build if `node:http`, `node:net`, `node:tls`, `createServer` or `.listen(` appear in shipped code. |
| A hosted database to breach | One SQLite file in `~/.siteless` (folder mode 0700). Nothing is uploaded. |
| Card data exposure | Luhn-valid card numbers are removed from inbound text and refused in drafts. |
| Silent auto-sending | Only `queue_approve` on one item, with `approved_by` recorded, sends anything (or standing approval / auto-reply the owner switched on, recorded in the log). Dry-run by default. |
| Undetected history edits | Append-only, SHA-256 hash-chained action log; SQLite triggers reject UPDATE/DELETE; `siteless_audit_log` verifies the chain. |

## What still matters

1. **The bot is the control panel.** Whoever can talk to your assistant can
   ask it to approve things. The skills tell it to require your explicit OK
   for each item, but the real control is the assistant's rules and the
   account it runs under.
2. **Prompt injection.** DMs, mentions and other outside text are
   attacker-controlled. They are stored as data and marked untrusted; approval
   steps mean a fooled model can only draft, not act.
3. **The machine.** Anyone with your user account can read the database and
   environment and run the CLI. The hash chain makes edits detectable, not
   impossible. Keep the machine patched and back up `~/.siteless`.
4. **The Telegram bot token and the optional LLM key.** `TELEGRAM_BOT_TOKEN`
   and `SITELESS_LLM_API_KEY` come from the environment only. They are never
   stored, never in a result, error or log (errors have the token removed), and
   never a command argument. Anyone with the token can control the bot: rotate it
   in @BotFather if it leaks. CI fails on common token patterns and `.env` files.
5. **Other people's conversations.** Users are strangers who trust you with
   their messages. Everything is stored on your computer and readable by you; the
   welcome message says so, `/delete` erases a user, and `agent_delete_user`
   does it on request. Per-user history only goes into that user's reply.
   Tell users where the data lives and comply with the privacy law that applies
   to you (for example the GDPR in the EU).
6. **Auto-reply is opt-in** because a model then talks to strangers with no
   review. It has no tools, only that user's chat, a short length cap and a daily
   per-user cap; it still can say wrong things.
7. **Webhooks.** A Telegram token has a webhook or long polling, not both.
   `agent_takeover` (deleteWebhook) switches off the app that owns the webhook,
   so it is dry-run unless live and confirmed.
8. **Dependencies.** One, pinned: `@fitzyracing/siteless-core`. Otherwise Node.js built-ins only (`node:sqlite` is still
   experimental in Node 22 and 24).

Report problems through a private security advisory on this repository.
