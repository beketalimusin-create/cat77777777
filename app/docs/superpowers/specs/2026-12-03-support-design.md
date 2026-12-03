# Support: AI helper, "write to the developer", automatic error reports

Date: 2026-12-03. Status: draft for Beket's approval.

## Why
Buyers of The Smartest Cat AI have no way to reach the developer: no support contact in the app or on the landing.
A buyer stuck on a problem asks for a refund or quietly stops using the app, and the developer never learns about
the bug. Beket wants three things: an AI helper inside the app that answers questions, a way to write to him, and
errors sent to him automatically so Claude can fix them and ship the fix through auto-update.

Success: a buyer with a problem gets an answer in the app within a minute, or reaches Beket on his phone; every new
kind of error shows up as a GitHub issue that Claude can read with `gh` and fix.

## Decisions Beket made
- Requests reach him in **Telegram** (instant phone notification from his own bot) and become **GitHub issues** in the
  private repo `beketalimusin-create/cat77777777`. No email sending from the server.
- Support email is **support@thesmartestcat.com** (mailbox on the Namecheap hosting, forwarded to his Gmail). He
  answers from Gmail "Send mail as" support@. The address goes on the landing, in Whop and in the app's Help panel.
- Errors: **ask the buyer once, then send automatically**. Can be turned off in Settings.

## Calls Claude made (Beket can change them)
- Support is for **everyone, trial included**: a stuck trial user is a lost sale. The helper runs on the buyer's own
  AI key, so it costs Beket nothing.
- The helper is **Maya** (the producer cat), so no new cat has to be painted.
- Spam guard on the server: at most 10 reports a day per install and 30 per IP address; size limits.
- Reports never contain API keys, the video topic, the script or project files.

## Goals
1. Help panel with Maya: chat answers from a built-in buyer guide, the app's current state and the last log lines.
2. "Write to the developer" form: message, optional email for a reply, "attach the log" checkbox, preview of exactly
   what is sent.
3. Automatic error reports after one consent question; a Settings switch.
4. Server side on the existing licence worker: store the report, create or update a GitHub issue, ping Telegram.

## Non-goals
Live chat with Beket inside the app; email sent by the server; a ticket system with statuses for the buyer; uploading
videos, projects or scripts; a 13th painted cat.

## Anti-goals (would count as failure even if it works)
- A key, licence key, password or the buyer's Windows user name leaving the computer.
- Beket's Telegram buzzing 50 times for the same bug.
- Reports sent before the buyer said yes.
- The helper spending Beket's tokens.

## Approaches considered
- **A. Ask once, then automatic (chosen).** One question at the first error; every later error goes out on its own.
  Beket learns about problems even from buyers who never write. Needs consent by privacy law, hence the question.
- **B. Only by button.** Simplest and most private, but most errors would never reach him.
- Channels: Telegram + GitHub (chosen) vs email only (needs a domain or a paid mail service for the server to send).

## How it works

### 1. App: Help panel (all buyers)
- A "Help" button in the sidebar above Settings, and a "Get help" link on every error toast and error stage.
- Two tabs: **Ask Maya** and **Write to the developer**.
- **Ask Maya**: a chat. System prompt = a built-in buyer guide (`resources/help/guide.md`, English, written from the
  buyer parts of КАК_ПОЛЬЗОВАТЬСЯ.md and the landing FAQ) + app state (version, licence: paid/trial, which providers
  have a key: yes/no only, the agents' models, the current project's stage and its error text) + the last 80 lines of
  the redacted log. She answers in the UI language, short, with exact button names; when she cannot solve it she
  says so and offers "Send this to the developer", which opens the form prefilled with the conversation.
- Model: the buyer's producer model (free fallbacks as in topics). No usable key: the tab shows the guide's FAQ and
  points to the form. Chat history lives only in memory, at most 20 turns.

### 2. App: Write to the developer
- Fields: message (10-4000 characters, required), email for a reply (optional, checked for shape), "Attach the log"
  (on by default). A "What will be sent" fold shows the exact JSON.
- Sent with: install id (random UUID made once and kept in settings; never the licence hwid), app version, Windows
  version, UI language, licence paid/trial, the current stage and error if any, the log when ticked.
- Success: "Sent. If you left an email, the developer answers there." Failure: the text stays in the form with
  "Could not send, try again later."

### 3. App: automatic error reports
- Setting `errorReports: 'ask' | 'on' | 'off'`, default 'ask'.
- Triggers: a stage ends in 'error' (engine.ts, not on Stop and not on the free daily limit); an uncaught exception
  in the main process; `render-process-gone`.
- First trigger while 'ask': a dialog "Something went wrong. Send error reports to the developer automatically? They
  contain the error, the app version and the log, without your keys, topics or files." Yes / No. Answer saved.
- When 'on': send `{kind:'error', stage, message, agent model, version, os, lang, licence, log tail}`. Locally the same
  fingerprint (stage + message with numbers removed) is sent at most once a day.
- Settings → a switch "Send error reports to the developer".

### 4. Redaction (both kinds, before anything leaves)
Reuse log.ts redact() and add: `C:\Users\<name>` -> `C:\Users\~`, email addresses except the one the buyer typed in
the reply field -> `[email]`, licence keys `CAT-...` -> `[licence]`. Covered by tests.

### 5. Server: POST /support on the licence worker
- Accepts JSON up to 64 KB; validates fields and lengths; rejects anything else with 400.
- Rate limit: counters in a new R2 bucket `smartest-cat-support` (`limits/<day>/<install>` and `<ip>`), 10 / 30 a day.
- Stores the report as `reports/<day>/<id>.json` in the same bucket.
- GitHub (secret `GITHUB_TOKEN`, fine-grained, only this repo, Issues read/write):
  - message from a buyer -> a new issue `[support] <first line>` with labels `support`;
  - error -> fingerprint lookup `fp/<hash>` in R2: new -> issue `[error] <stage>: <message>` labelled `error-report`;
    known -> one comment a day on that issue ("seen again: v1.0.3, ru, trial"), no new issue.
  - The log goes in a folded `<details>` block.
- Telegram (secrets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`): a short message with the kind, first line, reply email
  if any, and the issue link. Sent for every buyer message and only for NEW error fingerprints.
- If GitHub or Telegram fails, the report is still stored in R2 and the app gets ok.

### 6. Fixing loop
In a Claude session: `gh issue list --label error-report` / `--label support`, read the issue, fix, test, release
(auto-update delivers it), close the issue with "Fixed in 1.0.x". Beket answers buyers who left an email.

## Beket's part (about 5 minutes, nothing goes in chat)
1. Telegram: @BotFather -> /newbot -> copy the token into `C:\AgentStudio\secrets\telegram_bot_token.txt`; send any
   message to the new bot (Claude then finds the chat id through the bot).
2. GitHub: Settings -> Developer settings -> Fine-grained tokens -> only `cat77777777`, permission Issues: Read and
   write -> token into `C:\AgentStudio\secrets\github_issues_token.txt`.
3. Done 2026-12-03: support@thesmartestcat.com exists and forwards to his Gmail; he adds it as "Send mail as".
Claude uploads the tokens as worker secrets without printing them.

## Also
- Landing privacy text and the app's first-run agreement get one line about optional error reports.
- Russian strings for everything new; other UI languages fall back to English as today.

## Testing
- Pure tests (scripts/test-text.mjs): redaction, fingerprint, report payload builder, consent state.
- Worker tests (license-server/lib.test.mjs): validation, rate limit keys, issue title/body, fingerprint dedupe.
- Live: one buyer message and one forced error from a dev build to the real worker, Telegram ping and issue checked,
  then the test issues closed. The helper chat tested with a free model only.

## Left to the builder
Exact panel layout and copy, the guide's wording, the dialog style, file and function names.
