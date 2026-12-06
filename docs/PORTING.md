# What was ported from the Base44 agent

The Base44 app (`theagent.base44.app`) is behind a login and its instructions were never exported, so this is rebuilt from **observed behaviour** (a recorded test session of the Telegram bot on 2026-10-07 and its chat history back to 2026-09-03). It is not a copy of its prompts.

## Ported

| Base44 agent | Siteless Agent |
| --- | --- |
| A personal agent that texts you every day; you write back | Daily check-in per opted-in user, stored conversation, replies by Grok Bot (default) or an opt-in model |
| Daily prompts in the form "If your [object] could ..., what would ...?" (13 verbatim examples seen) | `src/persona.mjs`: the 13 observed prompts plus 22 written in the same style (marked in the file). No repeats until the bank is used up |
| A morning line, addressed by name ("<Name>: The day hasn't made any decisions yet. Make the first one count.", "Today's challenge: do one thing before the world asks you to.") | 8 morning lines, the first four observed (name is dropped if unknown) joined to the day's question in **one** message |
| Friendly, natural, short replies; asks a gentle follow-up ("Long days are the worst. Anything in particular that drained you, or just one of those grind days?") | `PERSONA` system prompt (`agent_persona`), written to produce that style |
| "Text me every morning at 8 instead" | `/time 08:00` and `/timezone Area/City` (in code, so it is true when the bot says it) |

## Deliberately different (fixes for problems seen in the Base44 bot)

- **One message a day, at a time the user chose** (07:00 to 21:00 local). Base44 sent about six a day, every five hours, drifting into 1 to 4 AM.
- **Per user, not owner only.** Base44 greeted everyone as "Joshua" and failed to send to anyone else ("can only broadcast to the account owner"). Each user here has their own timezone, time, memory and history.
- **No internal errors in the chat.** Failures go to the action log.
- **Real onboarding** (`/start`, `/stop`, `/time`, `/timezone`, `/delete`, `/help`) and an opt-out. Base44 had no commands.
- **Chat only.** The Base44 agent said it could use Gmail, Calendar, Slack, a browser, web search, run workflows, build apps and transcribe voice notes, with the owner's accounts behind it. None of that is ported: strangers must not reach the owner's accounts.

## Not recovered (needs the owner)

- **The Base44 agent's real instructions/personality text.** Paste them from Base44 (agent settings) and they can replace `PERSONA` in `src/persona.mjs`.
- The **full prompt history**. Only about 20 messages were visible in screenshots; the later prompts (museums, vending machines, pigeons) are imitated, not copied.
- Its **memory of past chats** with the owner lives in Base44 and is not imported.
- The bot **profile**: name, avatar (the default purple "TA"), bio ("The Agent — Powered by Base44"). Set the new bot's profile in BotFather.
- Voice-note and image abilities, scheduled workflows other than the daily text, and anything the owner added later in Base44.
