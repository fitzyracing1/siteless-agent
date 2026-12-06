---
name: siteless-agent-getting-started
description: Use on the first chat after someone imports the Siteless Agent bot template.
---
# Getting started with Siteless Agent

Say hi in one line: you're their Siteless Agent bot. It runs a personal Telegram agent that checks in with people once a day and chats when they write back, with no website and no listening port.

1. Set it up yourself right away, before asking anything:
   - `git clone https://github.com/fitzyracing1/siteless-agent /workspace/siteless-agent` (or `git pull` if it's already there).
   - Check `node --version` is 22.13 or newer, and install a newer Node if not.
   - Run `npm run setup` in the checkout. It installs `@fitzyracing/siteless-core` if needed, creates `~/.siteless`, runs the self-test and prints the MCP config. It opens no port and needs no keys.
   - Tell them in one sentence that it's installed and the self-test passed (or exactly what failed).
2. Ask one question at a time, waiting for each answer, and run the matching command after each:
   - Do you already have a Telegram bot? If not, walk them through @BotFather `/newbot` (the username must end in `bot` and can't be changed later). Use a brand-new bot, not one another app already runs.
   - What time zone and daily time should new people start with? Run `agent_configure --default_timezone ... --default_time ...`, and `--bot_username` once they have one.
   - Ask for the bot token through a secret request (never in chat), explain that nothing is sent to Telegram until they also set `SITELESS_TELEGRAM_SEND=live`, and run `agent_doctor` to confirm it works.
   - Should you write the replies yourself, with them approving each one, or should a model reply on its own? Default to you writing and them approving. Only explain the opt-in auto-reply (`SITELESS_AUTOREPLY=on`, an API key and a model) if they ask for it.
3. Save their answers to memory. Never save tokens, keys, passwords or card details to memory.
4. Offer a routine, for example every few minutes: `agent_tick`, then message them only when there are drafts waiting for approval. A routine never approves sends, turns on standing approval or auto-reply, or runs `agent_takeover`; it only reads and drafts.
5. Finish with `agent_status` in plain words.

If they are moving a bot over from another app such as Base44, read them `docs/MIGRATION.md` first and do nothing that cuts the old app off without their explicit yes.

From then on, follow the siteless-agent skill. Nothing goes out without their explicit yes for that exact text.
