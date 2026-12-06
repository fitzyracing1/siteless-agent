# Moving The Agent's Telegram bot from Base44 to Siteless Agent

**Nothing in this repository does this for you, and nothing here has been done.** This is the plan to follow once the owner decides to switch. The Base44 app is not touched by this repository.

## What changes

Base44 runs the Telegram bot itself. Siteless Agent talks to Telegram by **long polling** (`getUpdates`, outbound HTTPS only). A Telegram bot token can have a webhook **or** long polling, never both:

- If a webhook is set for the token, `getUpdates` fails with `409 Conflict`. `agent_poll` turns that into a plain error pointing here.
- Removing the webhook (`deleteWebhook`) **switches the Base44 agent off for that bot**, because Base44 stops receiving messages. Base44 may set the webhook again if it thinks the channel is disconnected, which would break polling again. Disconnect the Telegram channel in Base44 first.
- The current bot has a Base44-generated username (starting `b44_`). Two things are **not verified** and must be checked before relying on it: whether Base44 lets its owner see the token (it may hold it itself, in which case you cannot move this exact bot), and whether Base44 re-creates the webhook.

## Recommended path: a new bot, keep the old one

This is also what the earlier plan for The Agent recommended (a separate bot, so strangers never share anything with the Base44 assistant that holds the owner's connectors).

1. In Telegram, message `@BotFather`, send `/newbot`, choose a name and a username (5 to 32 characters, ends in `bot`; **it can never be changed**). Keep the token secret.
2. Set `TELEGRAM_BOT_TOKEN` in the environment of the computer running Siteless Agent. Never paste it into chat.
3. `npm run --silent cli -- agent_doctor` shows the bot username and that no webhook is set.
4. Without `SITELESS_TELEGRAM_SEND=live` everything is a dry run: `agent_poll` can read messages and the outbox fills with drafts, but nothing is sent. Try it with a friend.
5. Set `SITELESS_TELEGRAM_SEND=live` when happy. Send `/start` to the new bot.
6. Leave the Base44 bot as the owner's personal assistant. Optionally use BotFather's `/setuserpic`, `/setdescription`, `/setabouttext` and `/setcommands` (start, stop, time, timezone, delete, help) on the new bot.
7. Update the landing page (`fitzyracing1/the-agent`) to point at the new `t.me/<username>` link. That is a separate change that needs the owner's OK.

## If you want to move the existing Base44 bot's token anyway

Only if you can get the token for that bot and accept switching Base44 off for it.

1. Tell every current user (the history shows about 3 users in the chat) that the Base44 agent will stop answering on that bot.
2. In Base44, disconnect the Telegram channel for The Agent, so it stops re-registering its webhook.
3. Set `TELEGRAM_BOT_TOKEN` and run `agent_doctor`. If `webhookSet` is true:
   `npm run --silent cli -- agent_takeover --confirm delete-webhook`
   This is a dry run until `SITELESS_TELEGRAM_SEND=live` is set too. It then calls `deleteWebhook` once. Add `--drop_pending true` only if you want to discard messages Telegram queued for the old webhook.
4. `agent_poll` now reads messages. Existing Base44 chat history is **not** imported: it lives in Base44. Everyone who wants the daily texts must send `/start` again, which is also the opt-in this service requires.

## Rolling back

Re-connect the Telegram channel in Base44 (it sets its webhook again). Siteless Agent's `agent_poll` will then report the 409 conflict and stop reading, which is the safe failure.

## What the owner must provide or approve

- A new bot token (or the Base44 bot's token, if obtainable) in the environment, never in chat.
- `SITELESS_TELEGRAM_SEND=live` to allow real sending.
- An explicit yes before `agent_takeover` is run.
- A bot username (permanent).
- Optional: standing approval for check-ins (`agent_configure --checkin_approval auto --standing_ok true`), and the opt-in auto-reply settings (`SITELESS_AUTOREPLY=on`, `SITELESS_LLM_API_KEY`, `SITELESS_LLM_MODEL`).
