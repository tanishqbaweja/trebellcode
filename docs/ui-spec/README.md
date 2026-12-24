# The new UI's behaviour spec

This folder describes Trebell Code's new UI (`ui-next/`): what a person sees and does, what the UI and the server send each other, and how each behaviour is checked. It is written in Trebell's own words, from Trebell's own code and plans. The new UI is built from it, beside the classic UI in `ui/`, and talks to the same server.

**Changelog.**

- 2026-12-24 (M3-spec): The spec of step 3 is written: `09-settings.md`, `10-usage.md` and `11-welcome.md`, and three new chapters, `17-harnesses.md`, `18-connections.md` and `19-providers.md`, with their strings in `strings.md`, their parts in `components.md`, and what they change in `00-principles.md` to `04-composer.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md`, `15-wire.md` and `16-performance.md`, each by an entry in its own changelog. Their data and sources lines are as of `aa57768b`. The chapter table names them, and the work-item table has their server and desktop work, S3-10 to S3-81. USAGE-BUDGET-01 and the lines on what leaves this computer (SETTINGS-REPORT-01) wait for the owner. Reason: the spec of Settings, harness setup, connections, providers, Usage and the first run.
- 2026-12-14 (R1-4): `02-sidebar.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and `components.md` written (their M1 parts), with their strings in `strings.md`; their data and sources lines are as of `land-218` at `d6177073`. The owed changelog entries applied: `strings.md` and `03-conversation.md` (U1-6), `notes/virtual-list.md` (PLUMB-2), `15-wire.md` (S1-6) and `12-desktop.md` (S1-14's watchdog, DESKTOP-WATCH-01); and, for the new chapters, `15-wire.md` WIRE-COEXIST-02 and `01-layout.md` LAYOUT-START-01. The work-item table lists S4-1 and S5-1, which `12-desktop.md` names. Reason: spec part 3.
- 2026-12-13 (R1-3): `03-conversation.md` and `strings.md` written (their M1 parts); Stop and Force stop move from `05-requests.md` to `03-conversation.md` (CONV-STOP-01), with the rest of a turn's end; a chapter or a changelog entry may give its lines as of a later commit than the first set's; the work-item table lists S1-1b, U1-4 and S3-2, which the chapters name. Reason: spec part 2.
- First written for `spec-M1-1`.

## How builders use it

A builder works from three things only: the spec, the brief of its work item, and Trebell's own code and tests (with the documentation of the libraries it uses). Everything a builder needs to know about a behaviour is in its item here. When an item is unclear or wrong, the builder asks, and the answer comes as a change to the spec, never as a note on the side.

- Each item's checks become tests named by the item's id and the check's letter, for example `LAYOUT-ERROR-01 b`.
- UI tests find elements by the item's test hooks (`data-tb` attributes), never by CSS classes or by the words shown.
- Server and protocol tests validate the frames an item describes against the schemas named in its test hooks.
- A behaviour built but not in the spec is either added to the spec or taken out of the build.

## The item format

Every behaviour is an item with an id, so code, tests and reviews can point at it. An item has these parts, in this order:

- **Heading:** the id and a short name, for example `### LAYOUT-ERROR-01 The error screen`.
- **Milestone:** when the new UI must first have it (see below). An item may name two, for a first part and the rest.
- **What the person sees:** the behaviour, from the person's side. Wire items say instead **what is sent, and when**; performance items say **what is measured**.
- **States:** every state the thing can be in, each named, with what moves it from one to the next.
- **Data:** where each fact the item shows or sends comes from: a place in Trebell's code (`file:line`) where it exists today, or the work item that will add it (listed below). A data line never points anywhere else.
- **Rules:** what must always hold.
- **Checks:** lettered cases written as given, when, then, concrete enough to become tests as they stand.
- **Test hooks:** for UI items the `data-tb` attributes the tests use (`data-tb` names the part, `data-tb-state` its state, other `data-tb-*` attributes what a test needs to tell parts apart); for wire items the names of the schemas in `src/ui-protocol/` that the server's tests check frames against and the new UI takes its types from; for performance items the probe a test build exposes.
- **Sources:** the Trebell code the item comes from (`file:line`) and the spec ids it relies on (other items, `LEDGER-*` rows of `ledger.md`, `WW-*` rows of `window-work.md`). Nothing else.

Item ids are `<CHAPTER>-<AREA>-<nn>`, for example `WIRE-HELLO-01`, or `PERF-P1` for the numbered performance checks. An id never changes and is never given to another item. An item that is dropped keeps its heading, marked Removed, with the reason.

Lines in data and sources lines are as of `land-218` at `607cf1c5`, unless the chapter or a changelog entry names a later commit for them (`03-conversation.md` and `strings.md` are as of `5262daff`; `02-sidebar.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and `components.md` as of `d6177073`; `09-settings.md`, `10-usage.md`, `11-welcome.md`, `17-harnesses.md`, `18-connections.md` and `19-providers.md` as of `aa57768b`). Code moves: read it there before relying on a line number.

### Milestones

- **M1**: projects, threads, the composer and a live Trebell Native turn, with its approvals and questions.
- **M2**: the threads of the other harnesses.
- **M3**: Settings (harness setup and Native's providers included), welcome and usage.
- **M4**: everything else: the right panel's tabs, the terminal, the palette and find in full, the desktop's extras, recovery and the composer's and conversation's further features.
- **M5**: polish (fit and look at every size, zoom and theme, focus after an action), accessibility, and the switch to the new UI as the default.

## Chapters

| File | Holds | State |
|---|---|---|
| `README.md` | This file: the format, the rules of the spec, the chapter list | Written |
| `00-principles.md` | Product principles (Native first, the model's work visible, calm streaming, keyboard first, the thin client), voice and strings rules, the look by role, density, motion and attention | Written (spec-M1-1) |
| `01-layout.md` | Regions, Trebell's sizes and limits, resizing, narrow windows, focus areas, empty and loading states, Home and the start screen, Settings and Usage as large modals, the error screen | Written (spec-M1-1) |
| `02-sidebar.md` | Sections, rows, statuses, actions, drag rules, search | Written (M1 parts, R1-4) |
| `03-conversation.md` | Row kinds, the live turn, folds, streaming and resync, the visibility setting, scrolling, history, errors, waits and limits, Stop and Force stop | Written (M1 parts, R1-3) |
| `04-composer.md` | Text entry, triggers, keys, input methods, paste, attachments, pickers, modes, send, steer, queue, stash | Written (M1 parts, R1-4) |
| `05-requests.md` | Approvals, questions, MCP forms, auto review denials | Written (M1 parts, R1-4) |
| `06-right-panel.md` | Tabs: Overview, Files, Diff, Git, Browser, Context, Goal, Agents, Runtime | To write (for M4) |
| `07-terminal.md` | Drawer, tabs, splits, links, keys | To write (for M4) |
| `08-palette-and-find.md` | Command palette, find in thread, all threads | Written (M1 parts, R1-4) |
| `09-settings.md` | The Settings window, the parts every section shares (a row, saving, putting back, a key, a slow action), and its sections Access, General, Appearance, Notifications, Shortcuts, Desktop, Projects, Storage, Labs and About | Written (spec-M3) |
| `10-usage.md` | The Usage window: what is left of every plan, what was used and cost, the chart, by model and by turn, work done outside, a budget, how long records are kept | Written (spec-M3); USAGE-BUDGET-01 waits for the owner |
| `11-welcome.md` | The first run: who does the work, where the person works, how much agents may do, and the start screen's suggestions | Written (spec-M3) |
| `12-desktop.md` | Window controls, the UI choice and recovery, notifications, tray, updates, SnapShots, Agent Browser, computer use, zoom | Written (M1 parts, R1-4) |
| `13-keyboard-and-focus.md` | Shortcut table, layers and Escape rules, focus areas and return | Written (M1 parts, R1-4) |
| `14-access-and-language.md` | Screen reader announcements, roles, right-to-left text, the string layer | To write (for M5) |
| `15-wire.md` | What the UI receives and sends, in Trebell's names, and the coexistence contract with the classic UI | Written (version 1, spec-M1-1) |
| `16-performance.md` | Bundle budgets and the performance checks, with how each is measured | Written (spec-M1-1) |
| `17-harnesses.md` | Settings' section Harnesses: each harness's state, installing, updating, signing in, keys, profiles, its own settings, Codex's own features, harnesses the person adds | Written (spec-M3) |
| `18-connections.md` | Settings' sections Connections (MCP servers and skills) and Git (code hosts, their accounts, commit and pull request texts, worktrees) | Written (spec-M3) |
| `19-providers.md` | Settings' section Models: Trebell Native's provider and key, what new threads start with, short texts, the person's models, prices, a gateway's limits | Written (spec-M3) |
| `components.md` | The component catalogue and its `data-tb` hooks | Written (M1 parts, R1-4; M3 parts, M3-spec) |
| `strings.md` | Every visible string with its id | Written for 01-layout, 02-sidebar, 03-conversation, 04-composer, 05-requests, 08-palette-and-find, 12-desktop, 13-keyboard-and-focus and the error screen (R1-3, R1-4), and for 09-settings, 10-usage, 11-welcome, 17-harnesses, 18-connections and 19-providers (M3-spec); later chapters add theirs |
| `ledger.md` | The carry-over ledger: every behaviour of the classic UI, its tests and the milestone the new UI carries it by | Written |
| `window-work.md` | Everything the classic window does besides drawing, and where each piece goes | Written |

The chapters stand by number, and Settings' sections have chapters of their own where they are large: 17 to 19 are part of the same window as 09. Later chapters may refine an item of an earlier one only through that item's own chapter, by the changelog rule below.

## Strings

Every string the new UI shows goes into `strings.md`, each with an id, and the UI takes it from there: no visible string is written anywhere else in the UI's code. A chapter quotes a string where its words are part of the behaviour; those quoted words are its first text, and `strings.md` is the one place it lives from then on. Strings follow the voice rules of `00-principles.md` (PRIN-VOICE-01 to PRIN-VOICE-03). Words the server sends (a harness's error, a file name, a model's text) are shown as they come and are not strings of the UI.

## Frozen chapters and the changelog

A set of chapters is frozen when the merge step tags it: this first set, `README.md`, `00-principles.md`, `01-layout.md`, `15-wire.md` and `16-performance.md`, is `spec-M1-1`; the set of step 3, `09-settings.md` to `11-welcome.md` and `17-harnesses.md` to `19-providers.md` with their strings and parts, is `spec-M3`. A frozen chapter changes only through a dated entry in the changelog at its top, which says what changed and why, newest first; the item's text then changes in place. Item ids never change. Builders read the changelog of each chapter they use before starting.

## Work items the data lines name

A data line that names a work item points at behaviour that does not exist yet. These are the items, in short. A number that is missing was never given.

| Id | What it adds |
|---|---|
| S1-1 | The local request guard: the server answers sockets and changes only from Trebell Code's own pages (done: `src/local-request-guard.mjs`, applied at `src/gui-server.mjs:2329` and `:3873`). |
| S1-1b | The development pages' origins taken as Trebell's own only while the development workflow opts in with `TREBELL_UI_DEV_SERVER=1` (set by `npm run gui:server:dev`), the new UI's page on port 5174 among them (done: `UI_NEXT_DEV_ORIGINS` and `uiDevServerOrigins`, `src/local-request-guard.mjs:18-25` as of `5262daff`). |
| S1-2 | The new UI served at `/next/` from `ui-next/dist` (or `TREBELL_UI_NEXT_DIST`), with its own fallback page (done: `src/gui-server.mjs:684-686`, `:3805-3806`). |
| S1-3 | The relay's clock and ids made injectable, and recorded "golden" frame sequences and read answers of today's code, compared after normalising times and generated ids. |
| S1-4a, S1-4b | The thread and turn parameters the classic window builds moved into shared modules in `src/`, used by the classic window and by the server's submit. |
| S1-5 | The stored `textSegment` item kind, skipped by every reader that exists today, and the read projection that keeps it out of classic windows' reads. |
| S1-6 | `trebell/hello` on both sockets, the per-window flag, frames shaped per window and timeline-shaped reads. |
| S1-7a | Trebell Native's model-call text as `textSegment` items, with superseded marks for replaced text. |
| S1-7b | Native's turn phases, usage after each model call, the stopping state and reasoning where the provider returns it. |
| S1-8 | Item ids and offsets on every streamed text for timeline windows, open items kept in the turn's live record, the timeline resume and `trebell/item/read`. |
| S1-9 | The relay's segmentation of a turn's text at tool calls, used by Native in M1. |
| S1-10a | The submit protocol (`trebell/turn/submit` and the submission events, with Native's follow-ups queued or steered), thread creation and turn start through the modules of S1-4a and S1-4b, the thread's record. |
| S1-10b | The send's other steps inside the submit: the clone wait, the file checks, automatic compaction, the checkpoint, the context packet and the goal. |
| S1-11 | The thread feed (`trebell/threads/list`, `trebell/threads/changed`, `trebell/thread/seen`) for every harness's threads, ordered by activity; the seen times, kept apart from the threads' meta records, and the feed's baseline, stored the first time the feed is listed, from which a thread never seen in the new UI counts as seen. |
| S1-12 | Native command output while the command runs. |
| S1-13 | The agent's pull request link and delegation answered by the server for the calling thread; the thread's own access level sent with browser and computer calls. |
| S1-14 | The desktop app's choice of UI, the developer switch, the boot watchdog, the `--classic-ui` flag and the way back to the classic UI (12-desktop: DESKTOP-CHOICE-01, DESKTOP-BACK-01, DESKTOP-WATCH-01). |
| S2-1 | Each harness reports its own start-up steps (starting its process, signing in, starting MCP servers, opening the session) as turn phases. |
| S2-2 | Segmentation and streaming identity for every relay harness. |
| S2-3 | The submit for every harness. Codex's threads come through the server's own window on its app-servers (WIRE-CODEX-01). |
| S2-5 | One server queue for every harness, which takes over the classic window's saved follow-ups. |
| S2-6 | Plans and task lists kept with their turn (WIRE-PLAN-01). |
| S2-7 | Verification planning, auto-settle, the snooze wake and restart continuation run by the server, announced so the classic window stops running them. |
| S3-2 | The limit a turn ended on, with its length and when it resets, as fields of the turn's error, rather than inside a harness's own message (10-usage: USAGE-LEFT-01, CONV-LIMIT-01). |
| S3-10 | `POST /api/settings` merges `nextUi` one key deep, refuses a value a new key cannot take, and changes nothing when it cannot save; a project's own value does not count as opening it (09-settings: SETTINGS-SAVE-01). |
| S3-11 | `GET /api/settings/sources`: how each setting came, and which projects and systems differ (09-settings: SETTINGS-CHANGED-01, SETTINGS-SOURCE-01). |
| S3-12 | Jobs: `GET` and `POST /api/jobs`, `trebell/job/changed`, the hello's feature `jobs` (09-settings: SETTINGS-JOB-01). |
| S3-13 | The settings `agentBrowser`, `agentComputer` and `backgroundChecks`, and what the server does by them (09-settings: SETTINGS-ACCESS-01, SETTINGS-BACKGROUND-01). |
| S3-14 | `POST /api/shortcuts`: one command's keys, several of them, every other rule kept; the classic UI saves through it (09-settings: SETTINGS-KEYS-01). |
| S3-15 | A theme's further colours kept, the themes folder's reader and its refusals, the theme library (09-settings: SETTINGS-THEMES-01, SETTINGS-LIBRARY-01). |
| S3-16 | Chats of every harness that can give them, listed by folder and brought in as jobs, named and cleaned as they were left, saying what stayed behind (09-settings: SETTINGS-CHATS-01). |
| S3-17 | Storage: the database's size and empty part, giving it back, old steps deleted by a rule (09-settings: SETTINGS-STORAGE-01). |
| S3-18 | About: what is new in each version, every harness's health and log, the facts of a report (09-settings: SETTINGS-ABOUT-01, SETTINGS-REPORT-01). |
| S3-19 | The desktop: the region and its clock, power and lock, checking for updates by itself and loading one again, the picture's key let go for a moment, refusals of that key and of its own file (09-settings: SETTINGS-DESKTOP-01, SETTINGS-TIME-01, SETTINGS-ABOUT-01, SETTINGS-KEYS-01). |
| S3-20 | The harness list at once, for this computer, and each harness's status pushed as its check ends (`?as=known`, `trebell/harness/changed`, the hello's feature `harnesses`) (17-harnesses: HARNESS-LIST-01). |
| S3-21 | `harnessesOff`, for all and for a project, kept out of what new threads are offered; the name and colour of every profile, for the threads that run in one (17-harnesses: HARNESS-USE-01). |
| S3-22 | Install, update, Update all and remove as jobs, with a code for each way they fail; first installs of Grok Build and Muse Code (17-harnesses: HARNESS-INSTALL-01, HARNESS-UPDATE-01). |
| S3-23 | Updates run with the tool that installed the harness, within npm's waiting period, and OpenCode's two further cases (17-harnesses: HARNESS-UPDATE-01). |
| S3-24 | An update or a changed profile reaches each thread with its next message; a turn that runs ends as it began (17-harnesses: HARNESS-UPDATE-01, HARNESS-KEPT-01). |
| S3-25 | Harnesses that keep themselves up to date (`harnessAutoUpdate`) (17-harnesses: HARNESS-AUTO-01). |
| S3-26 | Signing in without a terminal as a job, signing out, and OpenCode's providers (17-harnesses: HARNESS-SIGNIN-01). |
| S3-27 | The account of a profile: how it is billed, its plan, address and organisation (17-harnesses: HARNESS-SIGNIN-01). |
| S3-28 | One field of a profile saved alone, with its colour, variables, secrets, options and own switches (17-harnesses: HARNESS-PROFILE-01, HARNESS-ENV-01). |
| S3-29 | Antigravity from Google's own program or a copy beside the one in use, and a download that goes on (17-harnesses: HARNESS-ANTIGRAVITY-01). |
| S3-30 | A harness's `state`, `why` and `note` (17-harnesses: HARNESS-STATE-01). |
| S3-31 | Antigravity's profiles, ways in, and the person's own rules and servers (17-harnesses: HARNESS-ANTIGRAVITY-01). |
| S3-32 | Model lists for a project, a gateway and each of two accounts (17-harnesses: HARNESS-MODELS-01). |
| S3-33 | Versions known not to work, for Codex and Claude Code too, and models that need a newer version (17-harnesses: HARNESS-VERSION-01). |
| S3-34 | Codex's own calls for any profile, whichever harness is active, its actions as jobs and its own messages (17-harnesses: HARNESS-CODEX-01, HARNESS-SANDBOX-01, HARNESS-SETTINGS-01). |
| S3-35 | Harnesses the person adds: the list, getting and testing one, running it (17-harnesses: HARNESS-ADD-01). |
| S3-36 | `harnessCheckTime`, and checks that are really ended (17-harnesses: HARNESS-TIME-01). |
| S3-40 | `agentServers`, one list for all harnesses, and `GET` and `POST /api/connections`; the classic UI's `mcpServers` as a view of it (18-connections: CONNECT-SERVERS-01, CONNECT-SERVER-01). |
| S3-41 | What each session gets, in every harness's own way, when a change reaches a thread, and the line that names what it went without (18-connections: CONNECT-REACH-01). |
| S3-42 | What the server knows of each server, pushed as `trebell/connection/changed` (the hello's feature `connections`); what one offers, and trying it (18-connections: CONNECT-SERVERS-01, CONNECT-TOOLS-01). |
| S3-43 | Web services in every harness: an address of Trebell Code's own for one server in one session, and the small program for harnesses that take no addresses (18-connections: CONNECT-REACH-01). |
| S3-44 | `connection-secrets.json`, variables from this computer or a secret, `${NAME}` in options, addresses and headers, a key tried before it is kept (18-connections: CONNECT-KEYS-01). |
| S3-45 | Signing in to a server as a job, with registering, an app of the person's own, renewing and signing out, and the same for harnesses' own servers (18-connections: CONNECT-SIGNIN-01). |
| S3-46 | The servers and skills of each harness's own, read as each allows, and bringing servers in (18-connections: CONNECT-OWN-01, CONNECT-BRING-01, CONNECT-SKILLS-01). |
| S3-47 | `connectionSwitches`, for all, a system, a project and a thread, what holds a harness's own server or skill off, and `GET` and `POST /api/connections/thread` (18-connections: CONNECT-SCOPE-01, CONNECT-OWN-01, CONNECT-SKILLS-01). |
| S3-48 | `skillFolders`, given to each of Codex's app-servers, and Codex's calls for skills (18-connections: CONNECT-SKILLS-01). |
| S3-50 | `GET` and `POST /api/source-control/hosts`: each host's state and accounts, pushed, and signing in as a job (18-connections: CONNECT-HOSTS-01). |
| S3-51 | Bitbucket's token kept here, tried first, and used before the variables (18-connections: CONNECT-BITBUCKET-01). |
| S3-52 | `githubAccounts` and a project's `githubAccount`: a folder for each account, and what a project's processes get (18-connections: CONNECT-GITHUB-01). |
| S3-53 | Worktrees: removing as a job, days that count from the last work in one, a worktree whose last thread is gone, a project's changed values in its worktrees, and a submit that makes a removed one again (18-connections: CONNECT-WORKTREE-01). |
| S3-60 | `POST /api/providers` for the new UI: the named provider's models whichever harness is active, Test, how a key did last and who stands on it, a code for each refusal, turns stopped when their key goes, and other harnesses' saved levels kept through a pick (19-providers: PROVIDER-KEY-01, PROVIDER-CHOOSE-01). |
| S3-61 | One model of the person's own changed at a time: its ID, name, level, speed and price (`POST /api/own-models`) (19-providers: PROVIDER-OWN-01, PROVIDER-PRICE-01). |
| S3-62 | `newThread` and `planFallback`, and `usedUp` for each profile in `GET /api/harnesses`, read again for the one a draft would start in (19-providers: PROVIDER-START-01, PROVIDER-FALLBACK-01). |
| S3-63 | `shortTexts`: a provider's model or a program on this computer writes short texts; its test; a request that names the thread's harness (19-providers: PROVIDER-TEXTS-01). |
| S3-64 | The makers' public prices, `turnCost`, and `GET /api/model-prices` (19-providers: PROVIDER-PRICE-01). |
| S3-65 | A turn's record keeps its speed, the length of its prompts and whether it was billed (19-providers: PROVIDER-PRICE-01). |
| S3-66 | `modelsCountAs`: models that count as another, or not at all (19-providers: PROVIDER-SAME-01). |
| S3-67 | `gatewayLimits`: a gateway's address and key, reading its answer, and its limits beside a profile's (19-providers: PROVIDER-GATEWAY-01). |
| S3-70 | `GET /api/usage/limits`: what is left of every account at once, each last reading kept, read again and pushed (`trebell/usage/changed`, the hello's feature `usage`) (10-usage: USAGE-LEFT-01, USAGE-PACE-01). |
| S3-71 | Codex's limits, credits, stops and figures for every profile, and an earned reset whose end is known also when Codex stopped (10-usage: USAGE-CODEX-01, USAGE-RESET-01). |
| S3-72 | OpenCode 2's and Antigravity's own limits, and from which version on (10-usage: USAGE-PLANS-01). |
| S3-73 | Records without a ceiling, with their profile, a table to add up from, `usageKeepDays`, and clearing that spares a goal's count (10-usage: USAGE-HISTORY-01, USAGE-COUNT-01). |
| S3-74 | `GET /api/usage/summary`: the figures, the bars and the models of a time and a place (10-usage: USAGE-USED-01, USAGE-CHART-01, USAGE-MODELS-01, USAGE-SAVED-01). |
| S3-75 | `GET /api/usage/turns`: the latest turns with their models (10-usage: USAGE-TURNS-01). |
| S3-76 | The first turn of a Claude Code conversation in a new process counts itself alone (10-usage: USAGE-COUNT-01). |
| S3-77 | `usageOutside`: the use of chats outside Trebell Code, read as a job (10-usage: USAGE-OUTSIDE-01). |
| S3-78 | `monthBudget`, what came to it, and its two notices (10-usage: USAGE-BUDGET-01). |
| S3-79 | What a turn and a thread came to, with the thread's usage (10-usage: USAGE-COUNT-01, COMPOSER-CONTEXT-01). |
| S3-80 | `chatAccess`: a yes or a no for each harness whose chats Trebell Code would read, which harnesses that is, the refusal without a yes, and Codex's own list read into the sidebar only with one (11-welcome: WELCOME-ASK-01). |
| S3-81 | Which of the folders found are busy, a folder that becomes a project without a chat, and a path checked before it becomes one (11-welcome: WELCOME-PROJECTS-01). |
| S4-1 | The agent's calls of the app's browser and computer tools answered by the desktop app's main process, so they work with the window hidden (12-desktop: DESKTOP-TOOLS-01). |
| S4-2 | Pushes instead of polls for what the right panel shows. |
| S4-4 | Bounded history: lighter pages, item bodies on demand, store-level page reads. |
| S4-5 | Desktop notifications that name their thread and open it when clicked; if two windows that can notify ever exist, the desktop app showing each event's id once. |
| S5-1 | The new UI made the desktop app's default, through the main process's choice of UI, with the classic UI still one step away (12-desktop: DESKTOP-CHOICE-01). |
| U1-1 | The new UI's scaffold: build, tokens, router, store, socket client, string module, `data-tb` hooks, the error screen. |
| U1-3 | Build plumbing: the bundle measurement taking a config and a base, the new UI's budgets, the packed-size check. |
| U1-4 | The conversation's virtual list, picked by measurement, and what it needs from the rows (done: TanStack Virtual; `docs/ui-spec/notes/virtual-list.md`). |
| U1-5 | The new UI's protocol adapter and store, which turn frames into a timeline, and a frame player for development and perf builds. |
| U1-8 | The conversation's Markdown drawn block by block, with the classic's block splitter carried over with its tests. |
| R1-3, R1-4 | The next spec chapters (see the chapter table). |
