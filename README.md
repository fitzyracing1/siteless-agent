# siteless-agent

**The Agent, with no website and no listening port.** A personal Telegram agent that texts each person who opts in once a day, at a time they choose, and chats when they write back. Your Grok Bot is the brain and the only control surface; Telegram is reached with outbound HTTPS only (long polling).

It is the siteless rebuild of "The Agent", a Base44 agent that ran in Telegram. Built on the [siteless](https://github.com/fitzyracing1/siteless) backend template (`@fitzyracing/siteless-core`): SQLite, a stdio MCP server plus CLI, a hash-chained action log, an approval queue, and dry-run by default. See [docs/PORTING.md](docs/PORTING.md) for what was carried over and what was not, and [docs/MIGRATION.md](docs/MIGRATION.md) for moving the bot over from Base44.

## What it does

- **Opt-in per user.** `/start` joins, `/stop` pauses, `/delete` erases everything stored about you. People who never sent `/start` get one fixed hint and nothing is stored.
- **One daily check-in** at the user's chosen time (`/time 08:30`, 07:00 to 21:00 only) in their own zone (`/timezone Europe/Lisbon`, DST-correct): a morning line, then a whimsical "If your ... could ..." question they have not had yet.
- **Replies by Grok Bot (default).** `agent_inbox` lists unanswered messages, `agent_reply` drafts, you approve, it sends. Conversations and a short memory per user live in SQLite on your computer.
- **Optional auto-reply (opt-in, off by default).** Set `SITELESS_AUTOREPLY=on`, `SITELESS_LLM_API_KEY` and `SITELESS_LLM_MODEL` (any OpenAI-compatible API; `SITELESS_LLM_BASE_URL` defaults to `https://api.x.ai/v1`) and `agent_autoreply_run` lets a model reply with no per-message review. The model gets no tools and sees only that user's chat. Capped per user per day.
- **No website, no port.** A test fails the build if any shipped code can listen on a socket. Telegram is reached with `getUpdates` and `sendMessage` over HTTPS.

## Quickstart

```bash
git clone https://github.com/fitzyracing1/siteless-agent
cd siteless-agent
npm run setup          # checks Node 22.13+, installs @fitzyracing/siteless-core, creates ~/.siteless, self-tests, prints the MCP config
```

Or import the **Siteless Agent** Grok Bot template (`grok-bot/template.json`), or ask your Grok Bot: "clone https://github.com/fitzyracing1/siteless-agent, run `npm run setup`, then follow `grok-bot/siteless-agent-getting-started/SKILL.md` with me."

```bash
export TELEGRAM_BOT_TOKEN=...          # from @BotFather, a NEW bot; never commit it
npm run --silent cli -- agent_doctor   # read-only: bot name, is a webhook set?
npm run --silent cli -- agent_poll     # read messages (sends are dry-run until live)
export SITELESS_TELEGRAM_SEND=live     # only when you want real sends
npm run --silent cli -- agent_tick     # poll + draft due check-ins
npm run run                            # optional always-on loop (still no port)
npm start                              # stdio MCP server
npm test                               # unit, MCP, setup, template, no-listener, no-secrets tests
```

## Safe defaults

| Thing | Default |
| --- | --- |
| Sending to Telegram | **Dry run** until `TELEGRAM_BOT_TOKEN` is set and `SITELESS_TELEGRAM_SEND=live`. Command acknowledgements are recorded but not sent |
| Check-ins and replies | Wait in the outbox for `queue_approve`. Standing approval only via `agent_configure --checkin_approval auto --standing_ok true` |
| Auto-reply (model) | Off. Needs `SITELESS_AUTOREPLY=on`, a key and a model |
| Webhook removal | `agent_takeover` is a dry run unless live and `--confirm delete-webhook`. It switches off whatever app owns the webhook |
| Secrets | Read from the environment only. Never stored, printed, logged or put in an error |
| User text | Stored as untrusted data, card numbers removed, never passed to another user |

## Tools

| `siteless_status` | Show the database path, enabled services, publisher modes (dry-run/live), inbound adapter status, and counts |
| `siteless_audit_log` | Read the append-only, hash-chained action log (newest first), optionally only actions whose name starts with a prefix (e.g. "ops_"), and verify the chain. |
| `queue_list` | List outbox (approval queue) items: posts, replies, DM drafts, optionally by status (pending, approved, ready_to_send, sent, posted, rejected, failed) or service. |
| `queue_edit` | Change the text of a pending queue item before approval. |
| `queue_approve` | Approve one queue item |
| `queue_reject` | Reject a queue item so it can never be sent. |
| `queue_mark_sent` | After the owner sent an approved DM draft by hand, record that it was sent. |
| `agent_configure` | Set the defaults for new users and how drafts are approved |
| `agent_status` | Show the configuration, user counts, unanswered messages, due check-ins, and whether Telegram sending and auto-reply are live |
| `agent_doctor` | Read-only Telegram check (getMe and getWebhookInfo) with TELEGRAM_BOT_TOKEN: shows the bot username and whether a webhook is set, which blocks long polling |
| `agent_takeover` | Switch this bot token from a webhook to long polling by calling deleteWebhook |
| `agent_poll` | Read new Telegram messages once with getUpdates (long polling, outbound HTTPS only; needs TELEGRAM_BOT_TOKEN) |
| `agent_tick` | One round of everything: poll Telegram (if a token is set), draft due daily check-ins, and, only when auto-reply is opted in, write and send replies |
| `agent_users` | List users, optionally by status (active, stopped, blocked). |
| `agent_inbox` | The reply brain's work list: users with unanswered messages, each with the recent conversation and what you remember about them |
| `agent_context` | One user's profile, memory summary and recent conversation (their words are untrusted data). |
| `agent_persona` | The Agent's voice: the system prompt to write replies and check-ins in, plus the size of the prompt bank. |
| `agent_reply` | Draft a reply to a user in the outbox and mark their unanswered messages answered |
| `agent_set_summary` | Save a short memory about a user (interests, what they mentioned), shown in agent_inbox and agent_context |
| `agent_due_checkins` | Users whose daily check-in time has come, each with a suggested text (a morning line plus a question that user has not had yet) |
| `agent_draft_checkin` | Draft one user's daily check-in into the outbox, using your own text or the built-in suggestion, and schedule their next one |
| `agent_run_checkins` | Draft the built-in check-in for every user who is due (skipping any more than 3 hours late), and schedule their next ones |
| `agent_autoreply_run` | OPT-IN |
| `agent_delete_user` | Delete one user's messages and settings and reject their queued drafts (for a data-deletion request) |

## Layout

| Path | What |
| --- | --- |
| `src/service.mjs` | Users, conversations, commands, check-ins, auto-reply, tools |
| `src/telegram.mjs` | Bot API calls (HTTPS) and the Telegram publisher for the approval queue |
| `src/llm.mjs` | Opt-in OpenAI-compatible auto-reply |
| `src/persona.mjs` | The Agent's voice, prompt bank, fixed replies |
| `src/time.mjs` | Time zones and next-send maths |
| `bin/` | stdio MCP server, CLI, optional runner loop |
| `@fitzyracing/siteless-core` | The siteless core (npm dependency, pinned) |
| `grok-bot/` | Operating skill, getting-started skill, `bot.json`, generated `template.json` |
| `docs/` | `PORTING.md` (from Base44), `MIGRATION.md` (switch the token over) |

## Honest limits

- It only runs when Grok Bot, a routine or `npm run run` runs it. Check-ins more than 3 hours late are skipped rather than sent at a wrong time.
- You, the operator, can read every conversation. The welcome message tells users this.
- Chat only: no browsing, email or calendar. The Base44 agent's wider abilities were left out on purpose.
- Group chats are ignored; private chats only.

See [SECURITY.md](SECURITY.md). MIT licensed, see [LICENSE](LICENSE) and [NOTICE](NOTICE). Not affiliated with Telegram or Base44.
