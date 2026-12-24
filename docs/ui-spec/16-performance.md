# 16 Performance

How big the new UI may be, and how fast it must stay while a thread streams, opens, scrolls and sits idle, each with how it is measured. The classic UI's budgets (B11 to B24, `tests/bundle-budgets.test.mjs` and `ui/e2e/perf-budgets.spec.js`) are the lines these start from: the new UI holds the classic's line or a better one.

**Changelog.**

- 2026-12-24 (M3-spec): PERF-P6 covers Usage and Welcome too. Reason: USAGE-WINDOW-01, WELCOME-PAGE-01.
- 2026-12-13 (R1-3): PERF-BUDGET-02: code colouring is measured, with its own limit in B11-next, in the item that adds the library, not in U1-3 (none is installed for the new UI yet). Reason: U1-3's questions, as settled for U1-3.
- 2026-12-13 (R1-3): PERF-P8: a row's height is estimated from its kind and its length (lines of text at the lane's width, lines of code), not from its kind alone: U1-4's census measured replies of 40 to 520 px and code blocks of 84 to 797 px within one kind. Reason: U1-4.
- First written for `spec-M1-1`.

## How the checks run

- Bundle budgets run in `npm run test:budgets` (`package.json:33`), beside B11, on a production build of `ui-next` with its base `/next/`.
- The other checks run in the new UI's e2e suite (`ui-next/e2e`): Playwright, headless Chromium, a 1600 by 980 window, one worker, against Trebell's real server and relay with scripted providers and harness SDKs (the shared fixtures, for example `ui/e2e/native-stream-fixture.js` and `ui/e2e/relay-history-harness.js`). They run alone, never beside another heavy run.
- Counts (renders, parses, requests, restyled elements, memory) do not depend on the machine and are held exactly. Times (PERF-P8, PERF-P9) are taken on the test machine as the middle value of three runs.
- The checks use a build of the new UI in its perf mode, which adds one probe, `window.__tbPerf`, and nothing else; production builds leave the probe out. The probe holds:
  - `rowRenders`: how often each conversation row drew, by the row's `data-tb-row-id`;
  - `composerRenders`, `sidebarRenders`, `headerRenders`, `panelRenders`: how often each region drew;
  - `markdownParses`: the length of the text of each Markdown parse;
  - `reset()`: sets every count back to zero.

## Bundle budgets

### PERF-BUDGET-01 The first load

- **Milestone:** M1.
- **What is measured:** what `/next/index.html` loads before the app can run: its scripts and every module they import statically (the initial JS), and its stylesheets (the initial CSS), each as raw and gzip bytes.

  | Measure | Target until M1 ends | The classic's limit today (B11) |
  |---|---|---|
  | Initial JS | 520 KB raw, 160 KB gzip | 640 KB raw, 201.3 KB gzip |
  | Initial CSS | 90 KB raw, 20 KB gzip | 690 KB raw, 102 KB gzip |

- **States:** target (until M1 ends) / limit (from M1's end, PERF-BUDGET-03).
- **Data:** the bundle measurement (`buildUi` and `bundleReport`, `scripts/perf/lib/bundle.mjs:8-49`); the classic's limits (`tests/bundle-budgets.test.mjs:235`). Two changes come first (U1-3): `buildUi` takes the Vite config to build with, where today it always builds `ui/vite.config.mjs` (`scripts/perf/lib/bundle.mjs:13`), and the initial set is found under the build's own base, where today it looks under `/assets/` only (`:32`), which a `/next/` build would not match, so it would measure 0 KB and pass.
- **Rules:**
  - The test fails when the initial set is empty.
  - The Markdown renderer is not in the initial set: the app starts loading it as it boots, by a dynamic import rather than a preload link, and a reply waits for it rather than show its Markdown as plain text (PERF-P7).
  - Font files are measured apart and count in neither measure.
- **Checks:**
  - a. Given a production build of `ui-next`, when the B11-next test runs, then the initial JS is at most 520 KB raw and 160 KB gzip, the initial CSS at most 90 KB raw and 20 KB gzip, and the initial set holds at least one script.
  - b. Given a build whose `index.html` names no script under its base, then the test fails, naming the empty initial set.
- **Test hooks:** the test "B11-next" in `tests/bundle-budgets.test.mjs`, reading `bundleReport`'s `initialJs` and `initialCss`.
- **Sources:** `scripts/perf/lib/bundle.mjs:8-49`; `tests/bundle-budgets.test.mjs:235-244`; LEDGER-PERF-49.

### PERF-BUDGET-02 Code loaded later

- **Milestone:** M1 (the lazy app code), M4 (the heavy parts).
- **What is measured:** every other script of the build. The app's own lazy code (Settings, the panels, the palette, Usage, Welcome) is measured together; the heavy parts that load only when a feature needs them are each measured apart, with a limit of their own.

  | Measure | Target | The classic's limit today (B11) |
  |---|---|---|
  | Lazy app JS | 750 KB raw, 240 KB gzip | 820.8 KB raw, 274.4 KB gzip |
  | The terminal's emulator | about 110 KB gzip | none |
  | Code colouring: its core, its JavaScript regex engine and one grammar | measured, with its own limit in B11-next, in the item that adds the library | none |
  | Math, only if it is added | about 80 KB gzip | none |

- **States:** target / limit (PERF-BUDGET-03).
- **Data:** `bundleReport`'s lazy chunks (`scripts/perf/lib/bundle.mjs:43-46`); U1-3; the code-colouring part from the item that adds the library.
- **Rules:**
  - A heavy part loads only with the feature that needs it, never as the app boots.
  - Code colouring needs no WebAssembly file: it uses its JavaScript engine, and shows plain text until a grammar has loaded.
- **Checks:**
  - a. Given a production build, then the lazy app JS, the heavy parts left out, is at most 750 KB raw and 240 KB gzip, and each heavy part is within its own limit.
  - b. Given `/next/` opened on a chat whose replies hold no code block, with the terminal closed, then the page loads none of the heavy parts.
- **Test hooks:** the test "B11-next"; the e2e suite records the scripts the page loads.
- **Sources:** `scripts/perf/lib/bundle.mjs:29-49`; `tests/bundle-budgets.test.mjs:235`.

### PERF-BUDGET-03 Limits only go down

- **Milestone:** M1's end, then every milestone.
- **What is measured:** each budget's limit over time. At the end of M1 every target becomes the size measured then, plus 5%. After that a limit only goes down, or up by exactly the growth measured, in a commit of its own whose subject says why, and the test file's comment records each change with the sizes, as B11's comment history does.
- **States:** target / limit set / limit lowered / limit raised by a measured growth.
- **Data:** the classic's record of each change to B11 (`tests/bundle-budgets.test.mjs:7-234`).
- **Rules:**
  - Reduce first: a change that grows a bundle first looks for its room in the code.
  - No limit is raised by more than the growth measured.
- **Checks:**
  - a. Given the M1 close, then the B11-next limits equal the sizes measured then plus 5%, and the comment names those sizes.
  - b. Given a later commit raising a limit, then it changes only the budgets test, its subject says why, and the rise equals the measured growth.
- **Test hooks:** the review of the budgets test's history at each milestone's close.
- **Sources:** `tests/bundle-budgets.test.mjs:7-235`.

### PERF-BUDGET-04 What the desktop app packs

- **Milestone:** M1.
- **What is measured:** the size of what the desktop app's package takes in, the production dependencies and the listed files, worked out without building the installer, against a recorded limit. The new UI's build, `ui-next/dist`, is among the listed files. A library used only inside the new UI's bundle is a development dependency, so the package does not carry it twice.
- **States:** within the limit / over it.
- **Data:** the files the package takes in (`package.json:112-122`) and its test (`tests/desktop-packaging.test.mjs`); U1-3.
- **Rules:**
  - The limit follows PERF-BUDGET-03.
- **Checks:**
  - a. Given the package's file list, then it names `ui-next/dist/**/*`.
  - b. Given the production dependencies, then none is used only by the new UI's bundle.
  - c. Given the packed size worked out, then it is within its recorded limit.
- **Test hooks:** the packaging test (`tests/desktop-packaging.test.mjs`).
- **Sources:** `package.json:112-122`; `tests/desktop-packaging.test.mjs`.

## The checks

### PERF-P1 A streamed delta draws only the row it grows

- **Milestone:** M1.
- **What is measured:** a reply streaming into a thread of 40 turns (each a message, a command with output and a short reply), at 24 characters a delta and 32 deltas a second, for 4 s:
  - the rows that draw: only the growing row, at most once a frame; every other row 0 times, except the working line's clock, at most once a second; the sidebar, the header, the panel and the composer 0 times;
  - the elements Chrome restyles for each delta, from a trace's style recalculations (their element counts): at most 40.
- **States:** streaming.
- **Data:** the probe's `rowRenders` and region counts; the classic's B23 and its limit of 40 elements a delta (`ui/e2e/perf-budgets.spec.js:278-280`); text kept per item and drawn once a frame (PRIN-CALM-01).
- **Rules:**
  - A row reads its own item from the store, so a delta wakes only that row.
- **Checks:**
  - a. Given the stream above, then `rowRenders` grows only for the streaming row (and the working line, at most once a second), and the region counts stay at 0.
  - b. Given the trace of the same 4 s, then the elements restyled per delta are at most 40.
- **Test hooks:** `window.__tbPerf.rowRenders`, `data-tb-row-id`.
- **Sources:** `ui/e2e/perf-budgets.spec.js:278-360`; LEDGER-PERF-20.

### PERF-P2 A streamed reply never parses its finished blocks again

- **Milestone:** M1.
- **What is measured:** a 20 KB Markdown reply streamed at 24 characters a delta and 32 deltas a second:
  - no single Markdown parse longer than 4 KB of text (each finished block and the open tail of the test reply are under 1 KB);
  - at most 200,000 characters parsed in all;
  - at most 17 commits a second: the 16 the classic's B16 holds for this stream, one for each batch the server sends, and 1 for the working line's clock, which ticks once a second and which the classic does not have;
  - the finished reply's HTML equals what the stream showed last.
- **States:** streaming / finished.
- **Data:** the probe's `markdownParses`; the classic's B16 and its limits, 16 commits a second among them (`ui/e2e/perf-budgets.spec.js:43`, `:50-80`); the server sends the first piece of a text at once and then starts a 50 ms timer at the first delta after each send (`src/agent-relay.mjs:2059-2060`, WIRE-STREAM-01), so a delta every 31.25 ms gives a send every 62.5 ms, 16 a second; the working line's clock (PRIN-VOICE-02); the classic's block splitter (`ui/src/markdown-blocks.js:1-7`), which the new UI carries over with its tests (U1-8).
- **Rules:**
  - Finished blocks are parsed once and kept; only the open tail is parsed again as it grows.
  - A batch from the server makes at most one commit; besides the batches, only the working line's clock commits, once a second.
- **Checks:**
  - a. Given the stream above, then no entry of `markdownParses` exceeds 4,096 characters and their sum is at most 200,000.
  - b. Given the same stream, then the commits counted through React's development hook average at most 17 a second, measured over the same span as B16 (from the send until the streamed text stops growing).
  - c. Given the turn's end, then the finished reply's HTML equals the streamed HTML it replaced.
- **Test hooks:** `window.__tbPerf.markdownParses`.
- **Sources:** `ui/e2e/perf-budgets.spec.js:43-80`; `ui/src/markdown-blocks.js:1-7`; LEDGER-PERF-15.

### PERF-P3 Typing draws only the composer

- **Milestone:** M1.
- **What is measured:** a 54-character sentence typed into the composer at one key every 20 ms, in a thread of 40 turns:
  - the composer draws at most once a key; the conversation's rows, the sidebar, the header and the panel 0 times;
  - the elements Chrome restyles per key, from a trace's style recalculations: at most 12.
- **States:** typing.
- **Data:** the probe's counts; the classic's B20 and its limit of 12 elements a key (`ui/e2e/perf-budgets.spec.js:239-264`); the classic's check that typing does not redraw the sidebar (LEDGER-PERF-23).
- **Rules:**
  - The shortcut table is consulted for no plain key typed in a field (PRIN-KEYS-01).
- **Checks:**
  - a. Given the sentence typed, then `composerRenders` grew by at most 54 and every other count by 0.
  - b. Given the trace of the typing, then the elements restyled per key are at most 12.
- **Test hooks:** `window.__tbPerf.composerRenders`, `window.__tbPerf.rowRenders`.
- **Sources:** `ui/e2e/perf-budgets.spec.js:239-264`; LEDGER-PERF-19, LEDGER-PERF-23.

### PERF-P4 Memory stays flat over 30 thread opens

- **Milestone:** M1.
- **What is measured:** six threads (two short ones, one of 40 turns, one with a 24 KB reply, one of 40 long replies and one of 300 turns) are opened once each, then a new draft, and the page settles; the JavaScript heap, the DOM nodes and the event listeners are read after two garbage collections. Then 30 more opens cycle through the six, the draft again, and the same reading: the heap grows at most 1.5 MB, the nodes at most 60, the listeners at most 10.
- **States:** before / after the 30 opens.
- **Data:** the classic's B24 and its limits (`ui/e2e/perf-budgets.spec.js:371-413`); the timeline cache of the 10 threads opened last (03-conversation), which holds all six before the first reading, so both readings include it.
- **Rules:**
  - What the cache keeps is bounded by its 10 threads, not by how often they are opened.
- **Checks:**
  - a. Given the procedure above, then the heap grows at most 1.5 MB, the nodes at most 60 and the listeners at most 10.
- **Test hooks:** Chromium's performance metrics (`JSHeapUsedSize`, `Nodes`, `JSEventListeners`) read through the test's DevTools session.
- **Sources:** `ui/e2e/perf-budgets.spec.js:371-413`; LEDGER-PERF-21.

### PERF-P5 Opening a short thread asks at most 5 requests

- **Milestone:** M1.
- **What is measured:** from the click on a short thread's row, not opened before, until its history shows and 1.5 s more: the HTTP requests to `/api/*` and the requests on the sockets, together, at most 5. The opening itself is two or three of them: `thread/resume`, `thread/turns/list`, and `trebell/thread/seen` when the thread was unseen.
- **States:** opening.
- **Data:** the classic's B13 and its limit of 5 (`ui/e2e/perf-budgets.spec.js:207-233`), which counts HTTP alone, the thread itself coming over the socket; WIRE-RESUME-01, WIRE-HISTORY-01, WIRE-FEED-04.
- **Rules:**
  - Opening a thread reads nothing the feed already gives (its title, status, project, pull requests).
- **Checks:**
  - a. Given two short threads listed, one of them unseen, and the page settled, when the person clicks the unseen one, then the page sends at most 5 requests in all from the click until 1.5 s after its history shows.
- **Test hooks:** the e2e suite records HTTP requests and the socket's outgoing frames.
- **Sources:** `ui/e2e/perf-budgets.spec.js:207-233`; LEDGER-PERF-18.

### PERF-P6 Nothing animates or asks at idle

- **Milestone:** M1 (the chat, the start screen, the error screen), M3 (Settings, Usage and Welcome), M4 (the panels).
- **What is measured:** on a chat after a finished turn, on the start screen, on the error screen and, from M3, with Settings or Usage open and on Welcome: once the page has settled for 1.5 s with the pointer away, no animation with infinite iterations runs; then for 10 s, the page sends no HTTP request and no request on its sockets. What the server pushes does not count.
- **States:** idle.
- **Data:** the classic's B15 (`ui/e2e/perf-budgets.spec.js:16`, `:23-38`) and its polling budgets (`:114-155`); LEDGER-PERF-48; PRIN-MOTION-01.
- **Rules:**
  - Nothing polls while nothing runs: what the right panel shows comes as pushes while the panel is open (S4-2); until then a panel that must poll does so only while it shows.
- **Checks:**
  - a. Given each screen above settled, then `document.getAnimations()` holds no running animation with infinite iterations.
  - b. Given each screen settled, then the page sends no request for 10 s.
- **Test hooks:** `document.getAnimations()`; the e2e suite's request records; `data-tb-loop` (PRIN-MOTION-01).
- **Sources:** `ui/e2e/perf-budgets.spec.js:16-38`, `:114-155`; LEDGER-PERF-14, LEDGER-PERF-48.

### PERF-P7 The first reply after a load reads as Markdown

- **Milestone:** M1.
- **What is measured:** after a fresh load of `/next/`, the first reply that streams shows as rendered Markdown from its first frame: an observer over the conversation records every text node added, and none holds the reply's Markdown source (a heading's `## `, a bold's `**`, a code fence) as plain text.
- **States:** the renderer loading / loaded.
- **Data:** the classic's B11 check in the browser (`ui/e2e/perf-budgets.spec.js:161-174`); the renderer loaded as the app boots (PERF-BUDGET-01).
- **Rules:**
  - Until the renderer has loaded, a reply's text is held and the working line shows; it is never drawn as plain text first.
- **Checks:**
  - a. Given a fresh load and a scripted reply beginning "## The relay" with bold text and a code block, then no text node added during the stream holds "## " or "**", and the heading and the bold show as such.
- **Test hooks:** the observer installed by the test before the page's scripts run.
- **Sources:** `ui/e2e/perf-budgets.spec.js:161-174`; LEDGER-PERF-16.

### PERF-P8 A long thread opens fast and scrolls without long tasks

- **Milestone:** M4 (it needs the server's bounded history, S4-4); from M1 the new UI's part is measured and reported, not held.
- **What is measured:** a thread of 1,000 turns, each a message, a command and a reply:
  - from the click to the first frame that shows its newest turn: at most 300 ms, and at most 100 ms when the thread is in the timeline cache;
  - a sweep from its end to its start, 40 wheel steps of 800 px, 50 ms apart: no task on the main thread over 50 ms.
- **States:** opening / opening from the cache / scrolling.
- **Data:** today the store reads and parses a whole thread before it pages it (`src/agent-thread-store.mjs:145-156`), which S4-4 changes; the classic keeps only nearby rows drawn (LEDGER-PERF-13) and a bounded sidebar (LEDGER-PERF-24).
- **Rules:**
  - Only the rows near the view are drawn; a row's height is estimated from its kind and its length (lines of text at the lane's width, lines of code) until it is measured, once (`docs/ui-spec/notes/virtual-list.md`).
- **Checks:**
  - a. Given the thread, when the person clicks it, then its newest turn shows within 300 ms (middle of three runs); opened again from the cache, within 100 ms.
  - b. Given the sweep, then the long tasks the page records during it are none over 50 ms.
- **Test hooks:** `PerformanceObserver` entries of type `longtask` and `mark`; `data-tb-row-id`.
- **Sources:** `src/agent-thread-store.mjs:145-156`; LEDGER-PERF-13, LEDGER-PERF-24.

### PERF-P9 A fast stream leaves the page free

- **Milestone:** M4.
- **What is measured:** 100 deltas a second for 30 s into the open thread, 50 to a reply and 50 to a command's output, played by the perf build's frame player (U1-5) so the server's batching does not slow them: the main thread is busy at most 35% of the time (the trace's task durations on the main thread over the 30 s), and no task lasts over 50 ms.
- **States:** streaming fast.
- **Data:** the frame player of the new UI (U1-5); text drawn once a frame per item (PRIN-CALM-01).
- **Rules:**
  - Deltas that arrive within one frame are drawn in that frame's one paint.
- **Checks:**
  - a. Given the stream above, then the main thread's busy share over the 30 s is at most 35% (middle of three runs), and no task exceeds 50 ms.
- **Test hooks:** the trace's main-thread tasks; `PerformanceObserver` `longtask` entries.
- **Sources:** PRIN-CALM-01; WIRE-STREAM-01.

### PERF-P10 The new UI stays within its bundle budgets

- **Milestone:** M1.
- **What is measured:** PERF-BUDGET-01 and PERF-BUDGET-02, by `npm run test:budgets`, which runs B11 for the classic and B11-next for the new UI.
- **States:** within / over.
- **Data:** `tests/bundle-budgets.test.mjs`; `package.json:33`.
- **Rules:**
  - Both budgets pass before any merge that changes `ui/` or `ui-next/`.
- **Checks:**
  - a. Given the merged head, when `npm run test:budgets` runs, then B11 and B11-next both pass.
- **Test hooks:** the tests "B11" and "B11-next" in `tests/bundle-budgets.test.mjs`.
- **Sources:** `tests/bundle-budgets.test.mjs:235-244`; `package.json:33`.
