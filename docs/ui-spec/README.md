# The new UI's behaviour spec

This folder describes Trebell Code's new UI (`ui-next/`): what a person sees and does, what the UI and the server send each other, and how each behaviour is checked. It is written in Trebell's own words, from Trebell's own code and plans. The new UI is built from it, beside the classic UI in `ui/`, and talks to the same server.

**Changelog.**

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

Lines in data and sources lines are as of `land-218` at `607cf1c5`, unless the chapter or a changelog entry names a later commit for them (`03-conversation.md` and `strings.md` are as of `5262daff`; `02-sidebar.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and `components.md` as of `d6177073`). Code moves: read it there before relying on a line number.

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
| `09-settings.md`, `10-usage.md`, `11-welcome.md` | Settings, Usage, first run | To write (for M3) |
| `12-desktop.md` | Window controls, the UI choice and recovery, notifications, tray, updates, SnapShots, Agent Browser, computer use, zoom | Written (M1 parts, R1-4) |
| `13-keyboard-and-focus.md` | Shortcut table, layers and Escape rules, focus areas and return | Written (M1 parts, R1-4) |
| `14-access-and-language.md` | Screen reader announcements, roles, right-to-left text, the string layer | To write (for M5) |
| `15-wire.md` | What the UI receives and sends, in Trebell's names, and the coexistence contract with the classic UI | Written (version 1, spec-M1-1) |
| `16-performance.md` | Bundle budgets and the performance checks, with how each is measured | Written (spec-M1-1) |
| `components.md` | The component catalogue and its `data-tb` hooks | Written (M1 parts, R1-4) |
| `strings.md` | Every visible string with its id | Written for 01-layout, 02-sidebar, 03-conversation, 04-composer, 05-requests, 08-palette-and-find, 12-desktop, 13-keyboard-and-focus and the error screen (R1-3, R1-4); later chapters add theirs |
| `ledger.md` | The carry-over ledger: every behaviour of the classic UI, its tests and the milestone the new UI carries it by | Written |
| `window-work.md` | Everything the classic window does besides drawing, and where each piece goes | Written |

Later chapters may refine an item of an earlier one only through that item's own chapter, by the changelog rule below.

## Strings

Every string the new UI shows goes into `strings.md`, each with an id, and the UI takes it from there: no visible string is written anywhere else in the UI's code. A chapter quotes a string where its words are part of the behaviour; those quoted words are its first text, and `strings.md` is the one place it lives from then on. Strings follow the voice rules of `00-principles.md` (PRIN-VOICE-01 to PRIN-VOICE-03). Words the server sends (a harness's error, a file name, a model's text) are shown as they come and are not strings of the UI.

## Frozen chapters and the changelog

A set of chapters is frozen when the merge step tags it: this first set, `README.md`, `00-principles.md`, `01-layout.md`, `15-wire.md` and `16-performance.md`, is `spec-M1-1`. A frozen chapter changes only through a dated entry in the changelog at its top, which says what changed and why, newest first; the item's text then changes in place. Item ids never change. Builders read the changelog of each chapter they use before starting.

## Work items the data lines name

A data line that names a work item points at behaviour that does not exist yet. These are the items, in short:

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
| S3-2 | Usage limit windows with their length and reset time, sent as fields rather than inside a harness's own message (M3). |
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
