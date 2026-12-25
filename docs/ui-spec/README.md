# The new UI's behaviour spec

This folder describes Trebell Code's new UI (`ui-next/`): what a person sees and does, what the UI and the server send each other, and how each behaviour is checked. It is written in Trebell's own words, from Trebell's own code and plans. The new UI is built from it, beside the classic UI in `ui/`, and talks to the same server.

**Changelog.**

- 2026-12-25 (M4-spec): The spec of step 4 is whole: four new chapters, `07-terminal.md`, `22-work.md`, `23-recovery.md` and `24-projects.md`, and the items of M4 in `01-layout.md` to `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and `16-performance.md`, with their strings in `strings.md`, their parts in `components.md`, and what they change in `00-principles.md`, `06-right-panel.md`, `09-settings.md` to `11-welcome.md`, `15-wire.md` (WIRE-WORK-01, WIRE-GOAL-01, WIRE-CHECKS-01, WIRE-TIMETABLE-01, WIRE-TERMINAL-01, WIRE-TERMINAL-02, WIRE-LIST-01, WIRE-PROJECTS-01, WIRE-ROOM-01, WIRE-THREAD-01, WIRE-AGENT-01), `17-harnesses.md` to `19-providers.md` and `20-git.md`, each by an entry in its own changelog. Their data and sources lines are as of `e903109f`. The chapter table names them, and the work-item table has their server and desktop work, S4-60 to S4-77, S4-80 to S4-90, S4-95 to S4-149, and S4-1, S4-4 and S4-5 as they are now. Every item that is named anywhere has its heading, but for three that come with step 2's last branches (CONV-PICTURE-01, CONV-MARK-01, CONV-HISTORY-03). What waits for the owner says so in its item. Reason: the second half of the spec of step 4.
- 2026-12-25 (M4-spec): The first half of the spec of step 4 is written: `06-right-panel.md`, and two new chapters, `20-git.md` and `21-browser.md`, with their strings in `strings.md`, their parts in `components.md`, and what they change in `00-principles.md` to `05-requests.md`, `08-palette-and-find.md`, `09-settings.md`, `12-desktop.md`, `13-keyboard-and-focus.md` (KEYS-TABLE-02), `15-wire.md` (WIRE-FOLDER-01, WIRE-PULL-01, WIRE-BACK-01), `16-performance.md` (PERF-BUDGET-05) and `18-connections.md`, each by an entry in its own changelog. Their data and sources lines are as of `e903109f`. The chapter table names them, and the work-item table has their server and desktop work, S4-2, S4-6 to S4-24 and S4-30 to S4-59. The second half, `07-terminal.md`, `22-work.md`, `23-recovery.md`, `24-projects.md` and what they add to the earlier chapters, is still to be written: an item these three name and no chapter has yet comes with it. Issues of Linear and Jira (GIT-ISSUES-01) and three young code hosts (GIT-HOST-01) wait for the owner. Reason: the spec of the right panel, Git and the browser.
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

Lines in data and sources lines are as of `land-218` at `607cf1c5`, unless the chapter or a changelog entry names a later commit for them (`03-conversation.md` and `strings.md` are as of `5262daff`; `02-sidebar.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and `components.md` as of `d6177073`; `09-settings.md`, `10-usage.md`, `11-welcome.md`, `17-harnesses.md`, `18-connections.md` and `19-providers.md` as of `aa57768b`; `06-right-panel.md`, `07-terminal.md` and `20-git.md` to `24-projects.md` as of `e903109f`, and so are those of the items of M4, and of what M4 adds to an item, in `01-layout.md` to `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and `16-performance.md`). Code moves: read it there before relying on a line number.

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
| `01-layout.md` | Regions, Trebell's sizes and limits, resizing, narrow windows, focus areas, empty and loading states, Home and the start screen, the pages of the main column, Settings and Usage as large modals, the error screen | Written (spec-M1-1; M4 parts, M4-spec) |
| `02-sidebar.md` | Sections, rows, statuses, actions, drag rules, search; the list by project and narrowed, sections and an order of the person's own, several threads at once, threads that are put away and the page of all of them, names, links, private threads, what an agent may tidy | Written (M1 parts, R1-4; M4 parts, M4-spec) |
| `03-conversation.md` | Row kinds, the live turn, folds, streaming and resync, the visibility setting, scrolling, history, errors, waits and limits, Stop and Force stop; what a text shows and names, going back, forks, side questions, quoting, a fresh start, long threads, the picture viewer, the conversation as a file | Written (M1 to M3 parts; M4 parts, M4-spec) |
| `04-composer.md` | Text entry, triggers, keys, input methods, paste, attachments, pickers, modes, send, steer, queue; chips, drafts put aside, dictation, skills, recipes, hidden keys, folders and documents, drawing | Written (M1 to M3 parts; M4 parts, M4-spec) |
| `05-requests.md` | Approvals, questions, MCP forms, auto review denials; what apps ask for, a card for a secret | Written (M1 to M3 parts; M4 parts, M4-spec) |
| `06-right-panel.md` | The right panel: its tabs, what is open in them, what it remembers and its room; Overview, Diff, Files and Log; the parts other chapters share (the list with a filter, the file viewer, the diff, remarks) | Written (spec-M4) |
| `07-terminal.md` | The person's terminals: the drawer with its tabs and splits, one in the right panel, the screen, the shell, links in the output, lines added to a message, text put in, keys, closing, what stays; running a project's actions | Written (spec-M4) |
| `08-palette-and-find.md` | The command palette, its ranking, what was said in any thread, the find bar | Written (M1 parts, R1-4; M4 parts, M4-spec) |
| `09-settings.md` | The Settings window, the parts every section shares (a row, saving, putting back, a key, a slow action), and its sections Access, General, Appearance, Notifications, Shortcuts, Desktop, Projects, Storage, Labs and About | Written (spec-M3) |
| `10-usage.md` | The Usage window: what is left of every plan, what was used and cost, the chart, by model and by turn, work done outside, a budget, how long records are kept | Written (spec-M3); USAGE-BUDGET-01 waits for the owner |
| `11-welcome.md` | The first run: who does the work, where the person works, how much agents may do, and the start screen's suggestions | Written (spec-M3) |
| `12-desktop.md` | The UI choice and the way back; starting, closing, the window, its zoom and windows of single threads; the menu of the right mouse button and spelling; running on behind the small icon; alerts; updates and early versions; pictures of windows; links and files that open Trebell Code; the `trebell` command and programs from outside; the agent's browser and computer tools | Written (M1 parts, R1-4; M4 parts, M4-spec) |
| `13-keyboard-and-focus.md` | Shortcut table, how a key press finds its command, layers and Escape, where the keyboard goes, Back and Forward, switching threads with a held key | Written (M1 parts, R1-4; M4 parts, M4-spec) |
| `14-access-and-language.md` | Screen reader announcements, roles, right-to-left text, the string layer | To write (for M5) |
| `15-wire.md` | What the UI receives and sends, in Trebell's names, and the coexistence contract with the classic UI | Written (version 1, spec-M1-1; what steps 2 to 4 send, by its changelog) |
| `16-performance.md` | Bundle budgets and the performance checks, with how each is measured; from step 4 the budget of each of its parts, a press before its code is in, what gives its memory back, the server in a process of its own | Written (spec-M1-1; M4 parts, M4-spec) |
| `17-harnesses.md` | Settings' section Harnesses: each harness's state, installing, updating, signing in, keys, profiles, its own settings, Codex's own features, harnesses the person adds | Written (spec-M3) |
| `18-connections.md` | Settings' sections Connections (MCP servers and skills) and Git (code hosts, their accounts, commit and pull request texts, worktrees) | Written (spec-M3) |
| `19-providers.md` | Settings' section Models: Trebell Native's provider and key, what new threads start with, short texts, the person's models, prices, a gateway's limits | Written (spec-M3) |
| `20-git.md` | The Git tab: the folder's state, committing, branches, stashes, conflicts, commits, the code hosts, pull requests, issues; file checkpoints and going back; worktrees | Written (spec-M4) |
| `21-browser.md` | The Browser tab: pages for the person and the agent, the address line, web servers, sizes, pointing and trying a change, the agent at work in a page and its browser tools, pictures and recordings, console and requests, sign-ins and profiles, what pages may use | Written (spec-M4) |
| `22-work.md` | The Work tab: goals, a turn's checks and a review, helpers and a conversation beside the thread, going on with another harness, one task on several models, what runs in the background, the page Running, the timetable; what agents can ask Trebell Code for | Written (spec-M4) |
| `23-recovery.md` | A start that fails and the file with the threads, a window, a harness or a network that broke, what goes on after a restart, a computer that runs low and a full disk, the log in files, settings that are linked, programs that must not stay behind, errors that stay until they were read | Written (spec-M4) |
| `24-projects.md` | Projects: the page of all of them and the menu of one, adding, making and cloning, its name and icon, actions and hooks, a thread that moves to another project, a folder that is gone, a project with several repositories; the page Environments, and threads in a WSL system or on a linked computer | Written (spec-M4) |
| `components.md` | The component catalogue and its `data-tb` hooks | Written (M1 parts, R1-4; M3 parts, M3-spec; M4 parts, M4-spec) |
| `strings.md` | Every visible string with its id | Written for 01-layout, 02-sidebar, 03-conversation, 04-composer, 05-requests, 08-palette-and-find, 12-desktop, 13-keyboard-and-focus and the error screen (R1-3, R1-4), and for 09-settings, 10-usage, 11-welcome, 17-harnesses, 18-connections and 19-providers (M3-spec), and for 06-right-panel, 07-terminal, 20-git, 21-browser, 22-work, 23-recovery and 24-projects with what step 4 adds to the earlier ones (M4-spec); later chapters add theirs |
| `ledger.md` | The carry-over ledger: every behaviour of the classic UI, its tests and the milestone the new UI carries it by | Written |
| `window-work.md` | Everything the classic window does besides drawing, and where each piece goes | Written |

The chapters stand by number, and Settings' sections have chapters of their own where they are large: 17 to 19 are part of the same window as 09. Three tabs of the right panel have chapters of their own too, 20, 21 and 22, in the panel of 06; the terminals of 07 stand under the message box or in that panel. 22 and 24 also hold pages of the main column (LAYOUT-PAGES-01). Later chapters may refine an item of an earlier one only through that item's own chapter, by the changelog rule below.

## Strings

Every string the new UI shows goes into `strings.md`, each with an id, and the UI takes it from there: no visible string is written anywhere else in the UI's code. A chapter quotes a string where its words are part of the behaviour; those quoted words are its first text, and `strings.md` is the one place it lives from then on. Strings follow the voice rules of `00-principles.md` (PRIN-VOICE-01 to PRIN-VOICE-03). Words the server sends (a harness's error, a file name, a model's text) are shown as they come and are not strings of the UI.

## Frozen chapters and the changelog

A set of chapters is frozen when the merge step tags it: this first set, `README.md`, `00-principles.md`, `01-layout.md`, `15-wire.md` and `16-performance.md`, is `spec-M1-1`; the set of step 3, `09-settings.md` to `11-welcome.md` and `17-harnesses.md` to `19-providers.md` with their strings and parts, is `spec-M3`; the set of step 4, `06-right-panel.md`, `07-terminal.md` and `20-git.md` to `24-projects.md` with theirs, is `spec-M4`. A frozen chapter changes only through a dated entry in the changelog at its top, which says what changed and why, newest first; the item's text then changes in place. Item ids never change. Builders read the changelog of each chapter they use before starting.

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
| S4-1 | The road between the server and the desktop app's main process, by which the agent's calls of the app's browser and computer tools are answered, also with the window hidden or closed (12-desktop: DESKTOP-TOOLS-01). |
| S4-2 | Pushes instead of polls for what the right panel shows: the folder watch, `trebell/folder/watch` and `trebell/folder/changed`, the hello's feature `folders` (06-right-panel: FILES-LIVE-01). |
| S4-4 | Bounded history: pages of folded turns, one turn read whole (`trebell/turn/read`), long outputs cut, a store that reads the rows of a page alone; the hello's feature `foldedTurns` (16-performance: PERF-P8). |
| S4-5 | Alerts by their event, with what called and its facts in the thread's record: each id shown once whichever window asks, kept until it was seen, taken back, opening its thread; the number on the icon; an alert from a browser tab (12-desktop: DESKTOP-NOTIFY-01). |
| S4-6 | `GET /api/workspace/folder`: one folder of the tree, with what Git ignores, links and chains (06-right-panel: FILES-TREE-01). |
| S4-7 | `GET /api/workspace/search?for=panel`: folders, ignored files, tracked `build` and `dist`, the letters that fit (06-right-panel: FILES-FIND-01). |
| S4-8 | `GET /api/workspace/text`: searching the text for the person, answered file by file (06-right-panel: FILES-SEARCH-01). |
| S4-9 | `POST /api/workspace/where`: one reader of file names and their lines for every chapter (06-right-panel: FILES-OPEN-01). |
| S4-10 | `GET /api/workspace/file?for=panel`: kinds, older writings, 2 MB in one piece, a file outside to read only, one as it stood in a commit (06-right-panel: FILES-VIEW-01). |
| S4-11 | `GET /api/workspace/lines`: a long file in pieces, and finding in it (06-right-panel: FILES-VIEW-01). |
| S4-12 | The raw address: names in any script, more kinds, a version, saving, a picture inside a document, a side of a comparison (06-right-panel: FILES-KINDS-01, FILES-LIVE-01, DIFF-VIEW-01). |
| S4-13 | The page server, on an origin of its own, and `POST /api/workspace/page` (06-right-panel: FILES-KINDS-01). |
| S4-14 | `POST /api/workspace/document`: tables, documents, sheets, slides and notebooks by their parts, and a key that stands for a file whose lock was opened (06-right-panel: FILES-KINDS-01). |
| S4-15 | `POST /api/workspace/inside`: archives and databases (06-right-panel: FILES-KINDS-01). |
| S4-16 | `PUT /api/workspace/file` for the new UI: every line keeps its end, a code with each refusal (06-right-panel: FILES-EDIT-01). |
| S4-17 | The desktop: an editor at the line in its project's window, the file itself on the clipboard, saving a copy, a picture the system can draw (06-right-panel: FILES-OPENIN-01, FILES-MENU-01, FILES-KINDS-01). |
| S4-18 | `GET /api/workspace/changes`: the files of any comparison, with counts, sorts, states and what is left out (06-right-panel: DIFF-SCOPE-01). |
| S4-19 | A changed file's lines, the lines between, and finding in all of them (06-right-panel: DIFF-VIEW-01). |
| S4-20 | `POST /api/workspace/changes/read` and `readChanges`: ticks that go when the file changes (06-right-panel: DIFF-FILES-01). |
| S4-21 | `POST` and `GET /api/workspace/changes/back`: a piece, a file or all taken back, and the way back from it, kept for 14 days and over a restart (06-right-panel: DIFF-BACK-01). |
| S4-22 | `GET /api/context/given`: what went with each of the last 20 messages of a thread (06-right-panel: PANEL-GIVEN-01). |
| S4-23 | `GET /api/traces` with kinds, trouble, a cursor and the turns it holds (06-right-panel: PANEL-LOG-01). |
| S4-24 | `GET /api/harnesses/behind`: the harness, the session and what it can do, for one thread (06-right-panel: PANEL-HARNESS-01). |
| S4-30 | Git actions as jobs with no time limit, their last line, one at a time in a folder, what stays after Cancel and half way, the request that undoes each, a code for each refusal, and no switch under a working agent or away from commits on no branch (20-git: GIT-RUN-01, GIT-BRANCH-01). |
| S4-31 | `GET /api/git/info?as=state`: the state of a folder's repository, its next step and why there is nothing to show (20-git: GIT-TAB-01, GIT-NONE-01). |
| S4-32 | Committing the files picked, through an index of its own, held to the branch and commit that were seen, its undo, and conflict marks in files Git shows nothing of (20-git: GIT-COMMIT-01, GIT-CONFLICT-01). |
| S4-33 | `autoFetch`: news from the code host by itself, in refs of its own; a pull by rebase or merge, and one by itself that waits for a working agent; a push onto a new branch (20-git: GIT-SYNC-01). |
| S4-34 | Branches, stashes, conflicts and commits: their routes and actions, and the branch a thread worked on last (20-git: GIT-BRANCH-01, GIT-STASH-01, GIT-CONFLICT-01, GIT-HISTORY-01). |
| S4-35 | Which host a server is (`codeHosts`), forks that go by their original, what each host can do, Gitea's own program, and publishing by HTTPS or SSH (20-git: GIT-HOST-01, GIT-PUBLISH-01). |
| S4-36 | `GET /api/source-control/prs?as=lines`: the pull requests of one project or all, what each waits for, and several actions in one go (20-git: GIT-PULLS-01, GIT-NEXT-01). |
| S4-37 | One pull request part by part, its story, kept and pushed (`trebell/pull/watch`, `trebell/pull/changed`), labels, pictures, documents and links into it (20-git: GIT-PULL-01). |
| S4-38 | The changes and commits of a pull request read with Git on every host, ticks by a file's own content, and the order in which files build up (20-git: GIT-CODE-01). |
| S4-39 | The checks of every host one by one, their logs, and starting them again (20-git: GIT-CHECKS-01). |
| S4-40 | Talks at lines, reviews sent as one, reviewers, emoji, people and numbers (20-git: GIT-REVIEW-01). |
| S4-41 | Merging held to the commit that was seen, merging by itself, queues, closing, bringing up to date and back, undoing, the message without agents' credits, and stacks (20-git: GIT-MERGE-01, GIT-STACK-01). |
| S4-42 | A pull request in one job from the commit on, templates of every host, and texts about the files picked (20-git: GIT-MAKE-01, GIT-TEXT-01). |
| S4-43 | Chips for a pull request, a check and a comment, a pull request an agent watches, trying one in a worktree with nothing of a fork's copy run before a yes, and tours (20-git: GIT-AGENT-01, GIT-TRY-01, GIT-TOUR-01). |
| S4-44 | Issues of every host that has them, their actions, and their threads (20-git: GIT-ISSUES-01). |
| S4-45 | The state of the files at a turn's end, whose each change is, and ignored files that were added (20-git: CHECKPOINT-KEEP-01). |
| S4-46 | `trebell/thread/back`: going back as one act of the server in every harness that can, with the files in every folder, helpers, Claude Code's notes and the meter (20-git: CHECKPOINT-BACK-01). |
| S4-47 | `GET` and `POST /api/worktrees`; a new or a shared worktree in the submit, where it is kept, its name and parts; its set-up as a job in every environment, and every folder of a worktree counted as in it (20-git: WORKTREE-MAKE-01, WORKTREE-SETUP-01, WORKTREE-LIST-01). |
| S4-48 | Moving a thread into a worktree and back, for the person and for agents (20-git: WORKTREE-MOVE-01). |
| S4-49 | Clearing worktrees by two rules more, squashes and rebases told as merged, submodules, with the last thread, the list of what went, and a worktree made again when it is needed, on the branch it was on (20-git: WORKTREE-CLEAR-01, WORKTREE-AGAIN-01). |
| S4-50 | Pages in the desktop's main process, `trebellDesktop.pages`: opening, placing, resting, keys, pages that open pages, Trebell Code's own address kept out (21-browser: BROWSER-TAB-01). |
| S4-51 | A page's steps, loading and stopping, zoom, finding, emptying cookies and cache (21-browser: BROWSER-ADDRESS-01). |
| S4-52 | Web servers found by the program that holds the port, for each thread and in every environment, with a passage to a linked computer (21-browser: BROWSER-SERVERS-01). |
| S4-53 | Why a page did not open, its console, its requests and the inspector (21-browser: BROWSER-FAIL-01, BROWSER-INSIDE-01). |
| S4-54 | A page's size, touch and look (21-browser: BROWSER-DEVICE-01). |
| S4-55 | Pointing at a page: its parts with their picture, one part in full, a change tried on it (21-browser: BROWSER-POINT-01). |
| S4-56 | The agents' browser tools in the main process: real presses, limits of time, ten tools more for the other harnesses, who has the page, the step's words (21-browser: BROWSER-TOOLS-01, BROWSER-AGENT-01). |
| S4-57 | Pictures and recordings of pages as files, `GET` and `POST /api/captures`, the recorder and its job (21-browser: BROWSER-PICTURES-01). |
| S4-58 | `browserProfiles`, `POST /api/browser/sign-ins` and its job, Zen (21-browser: BROWSER-SIGNINS-01). |
| S4-59 | What a page asks: use of a device, a name and a password, a certificate, leaving, boxes, downloads; `browserAllowed` (21-browser: BROWSER-ALLOW-01, BROWSER-FAIL-01). |
| S4-60 | `trebell/work/watch` and `trebell/work/changed`, the hello's feature `work`: a thread's goal, notes, checks, helpers, background, tasks and comparison, and their fields in its record (22-work: AGENTS-TAB-01). |
| S4-61 | A goal for every harness on the agent socket: in the submit, and `trebell/goal/change` with refusals, versions, notes, looks and earlier goals (22-work: GOAL-SET-01, GOAL-FOLLOW-01, GOAL-EDIT-01). |
| S4-62 | A goal that goes on, on the server for every harness: what stops and what waits, budgets, why it is paused, a restart (22-work: GOAL-RUN-01). |
| S4-63 | `began` on a turn no message began, one alert for turns that follow each other, and the brake after 25 of them (22-work: AGENTS-BEGAN-01). |
| S4-64 | The goals of Claude Code, OpenCode, Antigravity and Muse Code themselves (22-work: GOAL-HARNESS-01). |
| S4-65 | `turnChecks`: a turn's checks worked out and gone on with by the server, `trebell/checks/do`, a review on the agent socket for Codex too (22-work: GOAL-CHECKS-01, GOAL-REVIEW-01). |
| S4-66 | A record for every helper, whoever started it, its steps under an id of its own, `GET` and `POST /api/helpers` (22-work: AGENTS-LIST-01, AGENTS-OPEN-01). |
| S4-67 | `trebell/helper/start` for every harness, a helper's requests in the thread that started it, and its reply sent there (22-work: AGENTS-GIVE-01). |
| S4-68 | Trebell Code's own MCP server, also for harnesses in a WSL system and on a linked computer, `agentHelpers`, its tools for helpers, threads and MCP servers, and how long a call may take (22-work: AGENTS-TOOLS-01). |
| S4-69 | A thread that goes on with another harness: `handOver`, its stretches, `GET /api/thread-handover`, and an earlier conversation handed over with its words first (22-work: AGENTS-HAND-01). |
| S4-70 | Workflows of Claude Code and Muse Code, and what Claude Code says of messages between its sessions (22-work: AGENTS-FLOW-01). |
| S4-71 | `compare` in the submit, `GET` and `POST /api/comparisons`, and the comparisons of Diff for models (22-work: AGENTS-MODELS-01). |
| S4-72 | `background` in the submit: a draft put aside when nobody is there to take it back (22-work: AGENTS-SEND-01). |
| S4-73 | `GET` and `POST /api/background` for every harness, a session held while something of it runs, and the turn that begins when a command ends (22-work: AGENTS-BACKGROUND-01). |
| S4-74 | `GET` and `POST /api/running`: every program with its thread, processor and memory, now and before (22-work: AGENTS-RUNNING-01). |
| S4-75 | The timetable: `GET` and `POST /api/timetable`, the hello's feature `timetable`, times and zones (22-work: SCHEDULE-TASK-01). |
| S4-76 | Runs: checks before them, busy threads, missed ones, clock changes, quiet ones (22-work: SCHEDULE-RUN-01). |
| S4-77 | The timetable's tools for agents (22-work: SCHEDULE-ASK-01). |
| S4-80 | Terminals that belong to a thread and a folder: their record, `POST /api/terminals`, `trebell/terminals/list` and `trebell/terminals/changed`, the hello's feature `terminals`, `terminals` in the submit (07-terminal: TERMINAL-DRAWER-01). |
| S4-81 | What a terminal shows, kept beside its program by an emulator without a screen, and the socket of one terminal (`v=2`): its state, its output from a place on, its size, a program held back (07-terminal: TERMINAL-SCREEN-01). |
| S4-82 | `GET /api/terminals/shells` and `terminalShell`: the shells there are, the next best one, UTF-8, an environment without Trebell Code's own variables (07-terminal: TERMINAL-SHELL-01). |
| S4-83 | The shell's own signs of a prompt, a command, its end and its folder; what runs in a terminal, by them or by the process tree; several pasted lines as one text in PowerShell (07-terminal: TERMINAL-SHELL-01, TERMINAL-CLOSE-01). |
| S4-84 | A file for each terminal's text, written as it comes, with secrets taken out; terminals at rest after a restart and with a thread put away, closed ones brought back, `terminal-history.json` taken over (07-terminal: TERMINAL-KEEP-01). |
| S4-85 | A project action run in a thread's folder, its runs among the terminals, one terminal for all runs of an action in a folder (07-terminal: TERMINAL-ACTIONS-01). |
| S4-86 | Lines of a terminal made into a file for a message, with secrets taken out (07-terminal: TERMINAL-SEND-01). |
| S4-87 | `GET /api/search/messages`: words and phrases in the messages and last replies of every harness, the closest first, with their places; Codex's messages in a table of their own; threads by their linked pull requests (08-palette-and-find: PALETTE-SAID-01). |
| S4-88 | `GET /api/threads/find`: every place of some words in a thread, outputs and changes too when asked; `around` in `thread/turns/list` (08-palette-and-find: FIND-BAR-01). |
| S4-89 | The desktop: the two buttons beside the wheel of a mouse and a swipe sideways, over the window, a terminal and a page of Browser (13-keyboard-and-focus: KEYS-BACK-01). |
| S4-90 | The table of step 4's commands beside the classic's: the new ones, several keys, keys for one system, the further names of conditions; `POST /api/shortcuts` takes them (13-keyboard-and-focus: KEYS-TABLE-02, KEYS-MATCH-01). |
| S4-95 | `GET /api/projects?as=list` and one field changed at a time: favourites, an order, an archive, a note, and facts of Git and of the threads that come behind the list; a removed project kept for 30 days and brought back whole; `trebell/projects/changed`, the hello's feature `projects` (24-projects: PROJECT-PAGE-01). |
| S4-96 | A folder looked at as it is opened, several at once, folders of a WSL system picked on this computer, the folders of another system; a project made from a name, here and on a host; a General chat that becomes one with its files (24-projects: PROJECT-ADD-01, PROJECT-NEW-01). |
| S4-97 | Cloning as a job: any page of a repository, by name, what it is before it is cloned, the other way in, tidy folders, and what opens at its end (24-projects: PROJECT-CLONE-01). |
| S4-98 | The icon found in a project's files, `GET /api/projects/icon` (24-projects: PROJECT-LOOK-01). |
| S4-99 | Actions and hooks saved one at a time; commands of several lines in every shell; actions that run or end as their thread is put away; what `trebell.json` offers and what changed in it; what a hook prints (24-projects: PROJECT-ACTIONS-01, PROJECT-HOOKS-01). |
| S4-100 | A thread, or several, moved to another project, with Undo; a project's folder that is gone, told at once and taken over where it is now, with threads, worktrees and checkpoints; a submit refused with `folder-gone` (24-projects: PROJECT-MOVE-01, PROJECT-GONE-01). |
| S4-101 | A project with several repositories: finding them, their state, comparisons, checkpoints, commits and worktrees over all of them (24-projects: PROJECT-REPOS-01). |
| S4-102 | `GET` and `POST /api/environments` for the new UI: what each place has, its state with a code, adding, testing, removing with a way back; the harnesses, code hosts, servers and accounts of a place; every harness in its thread's own environment and folder, several at once, whichever one the classic has active; pictures that go along there; General chats there (24-projects: PROJECT-ENV-01). |
| S4-103 | Sections of the person's own and places in one order for every harness; `trebell/sections/do` and `trebell/threads/do`, one request for every action on one thread or 500, with what failed, what went along and one `undoId`; `look`, what a deletion would take along, and `all`, for every archived one (02-sidebar: SIDEBAR-SECTIONS-01, SIDEBAR-BULK-01, SIDEBAR-DELETE-01, SIDEBAR-ALL-01). |
| S4-104 | More of a thread's record for its row: since when it runs, when it came back, private, kept, a plan nobody has answered; a thread marked unread (02-sidebar: SIDEBAR-ROW-01, SIDEBAR-STATUS-01, SIDEBAR-MENU-01, SIDEBAR-PRIVATE-01). |
| S4-105 | `threadNames`: a name written after the first message, or when asked for (02-sidebar: SIDEBAR-NAME-01). |
| S4-106 | A snooze without an end; waking at its time, for a need and for a message, whichever window is open; `woke`; `settleQuietThreads`; a message that brings a thread back, from the archive too (02-sidebar: SIDEBAR-SNOOZE-01, SIDEBAR-AWAY-01). |
| S4-107 | `GET /api/threads`: every thread there is, with the archived ones, helpers and side questions, by words and filters, with no harness started (02-sidebar: SIDEBAR-ALL-01). |
| S4-108 | Links of a thread by the one key of a pull request or an issue, by itself whoever opened it; finding what can be linked; refused plainly (02-sidebar: SIDEBAR-LINKS-01). |
| S4-109 | The tools of agents for the list of threads and for projects, and `trebellChanges` on the card of each (24-projects: PROJECT-ASK-01; 02-sidebar: SIDEBAR-TIDY-01; 05-requests: REQUEST-APPROVAL-01). |
| S4-110 | `trebell/thread/fork`: a fork from any turn that has ended, also while one runs, in every harness, by its own copy or handed over; side questions; `from` and `forks` on a thread (03-conversation: CONV-FORK-01, CONV-SIDE-01). |
| S4-111 | `afterLimit`, `trebell/thread/afterLimit` and `waits`: a turn that goes on when its usage limit resets, over a restart, or a thread put away until then (03-conversation: CONV-LIMIT-01). |
| S4-112 | `trebell/thread/fresh`: a session that begins anew in the same thread and is handed nothing, as a stretch of its own (S4-69) (03-conversation: CONV-FRESH-01). |
| S4-113 | What a message says of itself: `about` on each thing that went along, `names` for the skills and keys in its words, `by`; `GET /api/attachments/file` and `POST /api/attachments/quote`; a code for a Claude Code stuck in Plan mode (03-conversation: CONV-MSG-01, CONV-QUOTE-01, CONV-EDIT-01; 04-composer: COMPOSER-CHIP-01). |
| S4-114 | `GET /api/threads/messages` and `/pictures`: those of a whole thread (03-conversation: CONV-MAP-01, CONV-VIEWER-01; 04-composer: COMPOSER-HISTORY-01). |
| S4-115 | Long outputs kept whole, `GET /api/threads/output`, the hits of a search as files and lines (03-conversation: CONV-OUTPUT-01). |
| S4-116 | `POST /api/threads/save` with its job `thread.save`, and `GET /api/threads/text`: a conversation as a web page, as Markdown and as text (03-conversation: CONV-EXPORT-01). |
| S4-117 | `POST /api/git/named`: which numbers and IDs of a text name a pull request, an issue or a commit (03-conversation: CONV-LINKS-01). |
| S4-118 | The tool `show_page`, the pages a thread keeps, `POST /api/thread-page` (03-conversation: CONV-EMBED-01). |
| S4-119 | Small apps of MCP servers: a connection of Trebell Code's own, `POST /api/connections/app` (03-conversation: CONV-APP-01). |
| S4-120 | `quiet` and `compactsAt` with a thread's usage, `compactFirst` in a submit, compacting a thread that went quiet, `compactAhead` in each harness (03-conversation: CONV-LONG-01). |
| S4-121 | `POST /api/attachments/place`: folders and large files by their place, what each harness is told so that it may read there, and the desktop's part (04-composer: COMPOSER-PATH-01). |
| S4-122 | A second reading of documents, without what their reader cannot see, for every harness but Trebell Native (04-composer: COMPOSER-DOCUMENT-01). |
| S4-123 | `GET /api/mentions`, files without words typed, the two files of a thread, skills in each harness's form, `GET /api/connections/skill` (04-composer: COMPOSER-MENTION-01, COMPOSER-SKILL-01). |
| S4-124 | `recipes` for all projects, `GET` and `POST /api/recipes`, `recipe` in the submit (04-composer: COMPOSER-RECIPE-01). |
| S4-125 | Drafts put aside: refused when 50 are there, and one put back as it was; a follow-up that was removed put back in its place (04-composer: COMPOSER-ASIDE-01, COMPOSER-QUEUE-01). |
| S4-126 | Dictation: the program and its models, `GET` and `POST /api/dictation` with the job `dictation.get`, the socket of the same address, the words of a window that went, services with a key, the microphone, `soundAttachments` (04-composer: COMPOSER-DICTATE-01, COMPOSER-VOICE-01). |
| S4-127 | `GET` and `POST /api/secrets`, the private file of each key and its time, a value covered wherever it comes up, `ask_for_secret`, and the program that asks for a command (04-composer: COMPOSER-SECRET-01; 05-requests: REQUEST-SECRET-01). |
| S4-128 | `trebell/thread/suggestion` with `suggestNext`; `firstSeenMs` on each model (04-composer: COMPOSER-SUGGEST-01, COMPOSER-MODEL-01). |
| S4-129 | A page an app or a server wants opened, as a card in every harness; questions that outlive a restart; helpers named helpers, and their cards in the thread that started them (05-requests: REQUEST-APP-01, REQUEST-KEPT-01, REQUEST-ASKER-01, REQUEST-PLACE-01). |
| S4-130 | The desktop's window: its place, size, screen and least size, the whole screen, the zoom in the main process, what Trebell Code's own page may use of the computer (12-desktop: DESKTOP-WINDOW-01, DESKTOP-ZOOM-01). |
| S4-131 | Windows of single threads: a list of windows, a bridge that answers the one that asked, their places kept (12-desktop: DESKTOP-WINDOWS-01). |
| S4-132 | What lies under the right mouse button, words for a wrong one, the languages and the dictionary; the menu bar of macOS from the commands (12-desktop: DESKTOP-MENU-01). |
| S4-133 | The start page, a start while the last one still closes, `GET /api/closing` and the question before quitting, Cmd+Q held (12-desktop: DESKTOP-START-01). |
| S4-134 | The server in a process of its own, started and watched by the desktop's main process; folders that do not answer (16-performance: PERF-P12). |
| S4-135 | What works and what waits, for the small icon; `keepAwake` and the hold on the computer (12-desktop: DESKTOP-KEEP-01). |
| S4-136 | Updates that let go, load by themselves and go in with the quit, one that did not go in, early versions and the way back, the installer's own steps, the trial of a release on older data (12-desktop: DESKTOP-UPDATE-01). |
| S4-137 | Pictures of a window by its number, lists of windows and screens, Trebell Code out of the way (12-desktop: DESKTOP-PICTURES-01). |
| S4-138 | The scheme `trebell`, files and folders opened with the app, several folders picked at once, files made ready and dragged out (12-desktop: DESKTOP-LINKS-01, DESKTOP-FILES-01). |
| S4-139 | The `trebell` command in the installed app, `server.json`, `POST /api/command`, answers in a fixed form (12-desktop: DESKTOP-COMMAND-01). |
| S4-140 | `outsidePrograms`, `POST /api/outside`, `trebell connect` and `/mcp/outside` (12-desktop: DESKTOP-OUTSIDE-01). |
| S4-141 | One opening of the threads' file with its number and `needs`; copies before a change, repair, a copy brought back; a start that fails with its code; the server started again when it ended (23-recovery: RECOVERY-START-01). |
| S4-142 | Windows that died or hang loaded again, with pauses; a graphics driver that fails without ending the app, and drawing without the card (23-recovery: RECOVERY-WINDOW-01). |
| S4-143 | Turns carried on after a restart by the server alone, three at a time; `error.restart`, `endedWithRestart`, `GET` and `POST /api/restart` (23-recovery: RECOVERY-RESTART-01). |
| S4-144 | `trebell/thread/restartAgent`, `trebell/thread/freshSession`; a first word that never comes; a broken connection of Codex waited for; `error.harness` (23-recovery: RECOVERY-HARNESS-01). |
| S4-145 | The computer's own certificates, for the server and what it starts; a change of network (23-recovery: RECOVERY-NETWORK-01). |
| S4-146 | `trebell/room/changed`, the hello's feature `room`, `POST /api/room`, `lowRoom`; a full disk held out (23-recovery: RECOVERY-ROOM-01). |
| S4-147 | The log in files, `POST /api/log` with the job `log.gather`, `trebell doctor` in full (23-recovery: RECOVERY-LOG-01). |
| S4-148 | Saves that keep a link and survive a power cut; groups of programs, `programs.json`, what a crash left ended at the next start (23-recovery: RECOVERY-FILES-01, RECOVERY-END-01). |
| S4-149 | Harnesses at rest by one rule, MCP servers' programs started by their first call, a harness started beside the other steps of a send (16-performance: PERF-REST-01, PERF-P13). |
| S5-1 | The new UI made the desktop app's default, through the main process's choice of UI, with the classic UI still one step away (12-desktop: DESKTOP-CHOICE-01). |
| U1-1 | The new UI's scaffold: build, tokens, router, store, socket client, string module, `data-tb` hooks, the error screen. |
| U1-3 | Build plumbing: the bundle measurement taking a config and a base, the new UI's budgets, the packed-size check. |
| U1-4 | The conversation's virtual list, picked by measurement, and what it needs from the rows (done: TanStack Virtual; `docs/ui-spec/notes/virtual-list.md`). |
| U1-5 | The new UI's protocol adapter and store, which turn frames into a timeline, and a frame player for development and perf builds. |
| U1-8 | The conversation's Markdown drawn block by block, with the classic's block splitter carried over with its tests. |
| R1-3, R1-4 | The next spec chapters (see the chapter table). |
