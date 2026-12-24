# 12 Desktop

What the desktop app does for the new UI: which UI its window loads and how the person gets back to the classic one, what happens when the new UI never draws, the notifications it shows, and the agent's calls of the app's browser and computer tools, which the window answers. The window's own controls (Minimize, Maximize or Restore, Close) and the header as the frameless window's drag region are 01-layout's (LAYOUT-HEADER-01). Its words are in `strings.md` under `desktop.*`.

In M1 the new UI is reached in the desktop app only through the developer switch; the classic UI stays the app's default. A browser tab picks its UI by its address: `/` is the classic UI and `/next/` the new one.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

- 2026-12-25 (M4-spec): DESKTOP-TOOLS-01: from M4 the browser's tools work on the pages of Browser, answered by the main process for the windows of the new UI. What waits for M4 names what 21-browser asks of the items to come. Reason: 21-browser (BROWSER-TOOLS-01, BROWSER-TAB-01).
- 2026-12-24 (M3-spec): DESKTOP-NOTIFY-01: every notification is silent, as the window plays the person's own sounds, and a turn that finished well can be left out. DESKTOP-TOOLS-01: a tool group the person switched off is gone from a turn, and a late call of it is refused by the server. The list for M3 is 09-settings'. Reason: SETTINGS-ALERTS-01, SETTINGS-ACCESS-01, SETTINGS-DESKTOP-01.
- 2026-12-24 (M1-LEDGER): DESKTOP-TOOLS-01: a call that comes before the tools' code waits for it, and is refused in the classic's words when that code cannot load (check e).
- 2026-12-15 (R1-4): DESKTOP-WATCH-01: when the watch loads the classic UI, it does so for that start only. The kept choice stays the new UI, so each start tries it again, and the log says why the classic was loaded (its check a too). Reason: S1-14's watchdog, as settled for R1-4's questions: a busy machine can miss the 15 s once, and switching back for good would hide the new UI from the developer testing it.
- First written for `spec-M1-3` (R1-4).

## Which UI the window loads

### DESKTOP-CHOICE-01 The desktop app's choice of UI

- **Milestone:** M1 (the choice, the developer switch and `--classic-ui`), M2 (the Labs switch in the classic UI's Settings), M5 (the new UI as the default).
- **What the person sees:** the desktop app keeps one choice of UI, the classic UI (the default) or the new one, and its window loads that UI at start: `/` for the classic, `/next/` for the new. In M1 only a developer switches to the new UI: starting the app with `--next-ui`, or with `TREBELL_NEXT_UI=1` in its environment, makes the new UI the kept choice. Starting it with `--classic-ui` makes the classic UI the kept choice and loads it, whatever was kept: the way back when the new UI cannot be used at all. The choice lives with the desktop app, apart from the server's settings, so a browser tab is never changed by it.
- **States:** classic / new.
- **Data:** the desktop's own preferences file, `desktop-prefs.json` in the app's user data folder, which already keeps the zoom (`desktopPrefsPath`, `desktop/main.mjs:138`; `desktop/desktop-prefs.mjs`), where S1-14 keeps the choice as `ui`; the window loads the GUI server's address (`openWindow`, `desktop/main.mjs:862-922`, its load at `:921`) and keeps to the app's own pages (`will-navigate`, `:900`); the new UI served at `/next/` (S1-2); the desktop bridge (`desktop/preload.cjs`), where S1-14 adds `ui.choice()`, `ui.useClassic()` and `ui.drawn()`; S1-14.
- **Rules:**
  - The classic UI is the choice until a developer switch or, from M2, the Labs switch makes it the new one.
  - The choice is read once, as the window loads; a change takes effect at the next load.
  - `--classic-ui` wins over every other way of choosing, for that launch and the next ones, until the choice changes again.
  - A prefs file that cannot be read gives the classic UI, and is not written over (as the zoom's is not, `desktop/main.mjs:140`).
- **Checks:**
  - a. Given a fresh install, when the desktop app starts, then the window loads `/`.
  - b. Given a hidden window (`TREBELL_TEST_HIDDEN=1`) started with `--next-ui`, then the window loads `/next/`; started again with no flag, it loads `/next/` again.
  - c. Given the new UI kept, when the app starts with `--classic-ui`, then the window loads `/`, and the next start with no flag loads `/` too.
  - d. Given a `desktop-prefs.json` that is not JSON, then the window loads `/` and the file is left as it was.
- **Test hooks:** the desktop test reads the window's address and `desktop-prefs.json` after each start.
- **Sources:** `desktop/main.mjs:138-140`, `:862-922`; `desktop/desktop-prefs.mjs`; LAYOUT-ERROR-01; S1-2; S1-14.

### DESKTOP-BACK-01 The way back to the classic UI

- **Milestone:** M1.
- **What the person sees:** every "Back to classic" of the new UI takes the person to the classic UI at once: the error screen's (LAYOUT-ERROR-01), the startup failure's (LAYOUT-ERROR-02), the version notice's (LAYOUT-NOTICES-01), the lane's note for a thread this window cannot send to (PRIN-NATIVE-01), "Open the classic UI" in the Settings dialog (LAYOUT-MODAL-01) and the palette's (PALETTE-RUN-01). In the desktop app it makes the classic UI the kept choice and loads it in the same window, so the next start opens it too; in a browser tab it goes to `/`.
- **States:** none of its own.
- **Data:** the bridge's `ui.useClassic()` (S1-14), which the main process answers by keeping the classic as the choice and loading `/` in the window; a page with no bridge goes to `/` itself.
- **Rules:**
  - The way back needs nothing that can fail in the page: no server request and no code loaded later, so the error screen's button works even when the page's own code broke.
  - The main process loads the classic UI itself, so the way back works while the GUI server answers and while the page cannot reach it.
  - Nothing the person was doing is lost by the way back: threads and running turns are the server's, and drafts are kept in the browser (WIRE-COEXIST-01).
- **Checks:**
  - a. Given the desktop app in a hidden window with the new UI kept, when the person presses the error screen's "Back to classic", then the window loads `/`, and after a restart it loads `/` again (LAYOUT-ERROR-01 check e).
  - b. Given a browser tab at `/next/`, when the person presses "Back to classic", then the tab goes to `/`.
- **Test hooks:** every Back to classic carries `data-tb-action="backToClassic"`, whatever its own hook: the error screen's `data-tb="error.backToClassic"` (LAYOUT-ERROR-01), the button in the lane's notes (`data-tb="empty"`, LAYOUT-EMPTY-01), the startup failure's, the version notice's, the Settings dialog's "Open the classic UI" and the palette's entry.
- **Sources:** LAYOUT-ERROR-01; LAYOUT-ERROR-02; LAYOUT-MODAL-01; PRIN-NATIVE-01; S1-14.

### DESKTOP-WATCH-01 When the new UI never draws

- **Milestone:** M1.
- **What the person sees:** with the new UI chosen, the desktop app watches its start. When the new UI's page has not drawn its first frame 15 s after the window began to load it, or its load fails (the server cannot serve `/next/`), or the page's process goes away before it has drawn, the app loads the classic UI in the same window instead, for that start only, and writes why in its log: the kept choice stays the new UI, so the next start tries it again. The person is in the classic UI and can work on at once. A page that drew its error screen or its startup failure has drawn: those offer their own way back.
- **States:** watching / drawn (the watch ends) / given up (the classic loaded).
- **Data:** the window's load and its page's process (`webContents`, `desktop/main.mjs:900-921`); the page says it has drawn once, after its first frame, through the bridge's `ui.drawn()` (S1-14); the time, 15 s, which `TREBELL_UI_WATCHDOG_MS` sets for tests; the app's log (`console.error` in the main process, where a failed start of the window is logged too, `desktop/main.mjs:1050-1052`).
- **Rules:**
  - The watch runs only for the new UI and only until its first frame: once drawn, a later break is the error screen's (LAYOUT-ERROR-01).
  - The watch never changes the kept choice: only a person's own choice does (the developer switch, `--classic-ui`, and the ways back of DESKTOP-BACK-01).
  - The classic UI says nothing of it in M1, as the classic changes only through its listed fixes; the log says which of the three cases happened.
  - The watch never runs in a browser tab.
- **Checks:**
  - a. Given a hidden window with the new UI chosen and a `/next/` page that never says it has drawn, with `TREBELL_UI_WATCHDOG_MS` 2000, then 2 s after the load the window loads `/`, the kept choice is still the new UI, and the log names the missed first frame; the next start loads `/next/` again.
  - b. Given the GUI server answering `/next/` with an error, then the window loads `/` at once.
  - c. Given a new UI that draws its first frame in 1 s, then after 20 s the window still shows `/next/`.
- **Test hooks:** the desktop test reads the window's address, `desktop-prefs.json` and the main process's log.
- **Sources:** `desktop/main.mjs:900-921`, `:1050-1052`; LAYOUT-ERROR-01; DESKTOP-BACK-01; S1-14.

## Notifications

### DESKTOP-NOTIFY-01 What the desktop's notifications say

- **Milestone:** M1 (the texts, from the feed's events), M3 (silent, with the window's own sounds), M4 (a click that opens the thread, S4-5).
- **What the person sees:** one notification for each event that calls the person (PRIN-ATTENTION-01), saying what the thread needs and naming it:
  - an approval waiting: "Approval needed", then "{thread} is waiting for your approval." ("Fix the parser's offsets is waiting for your approval.");
  - a question waiting: "Question for you", then "{thread} is waiting for your answer.";
  - a form waiting: "Form waiting", then "{thread} is waiting for you to fill in a form.";
  - a turn finished: "Turn finished", then "{thread} finished its turn.";
  - a turn failed: "Turn failed", then "{thread} stopped with an error."

  Until M3 it sounds only when the person's sound setting is on. From M3 it makes no sound of its own: the window plays the person's (SETTINGS-ALERTS-01). A click on it brings the window back in M1, and opens the thread from M4. In a browser tab there is none.
- **States:** none of its own.
- **Data:** the event and its id, `attention` `{id, kind}`, and what waits, `pending` (WIRE-FEED-03), with the rule for which events notify (PRIN-ATTENTION-01); the settings `notifications` and `notificationSound` (`src/trebell-state.mjs:43-44`); the bridge's `notify({title, body, silent})`, which the new UI also passes the event's id to (`desktop/preload.cjs:27`); the main process shows a notification only while the window is not both visible and focused, and a click brings the window back (`desktop/main.mjs:970-984`); the classic's texts (`desktopNotify`, `ui/src/App.jsx:1860`, its calls at `:3232`, `:3238`, `:3251`, `:3432`, `:3678`), most of which name no thread: only a finished turn of the thread the window shows names it (`:3432`), as does, on Codex, an auto review's denial (`:3531`).
- **Rules:**
  - The title says what the event is and the body names the thread by its title (WIRE-FEED-03); a thread with no title is "Untitled thread".
  - `silent` is the opposite of `notificationSound`, and from M3 always true; with `notifications` off, nothing is sent (PRIN-ATTENTION-01).
  - With "Also when a turn finishes well" off, a turn that finished well asks for none (M3).
  - The main process shows what the window asks for, unchanged in M1.
- **Checks:**
  - a. Given the bridge stub and a Native thread "Fix the parser's offsets" asking for an approval while the window is hidden, then `notify` is called once with the title "Approval needed", the body "Fix the parser's offsets is waiting for your approval.", `silent` true, and the event's id.
  - b. Given `notificationSound` on and a turn that fails, then `notify` is called with "Turn failed" and `silent` true, and the first of the two sounds plays once (until M3 `silent` false, and no sound of the window's).
- **Test hooks:** the e2e bridge stub records each `notify` call with its payload (PRIN-ATTENTION-01).
- **Sources:** `desktop/main.mjs:970-984`; `desktop/preload.cjs:27`; `ui/src/App.jsx:1860`; PRIN-ATTENTION-01; WW-REQ-2, WW-REQ-4, WW-REQ-9; LEDGER-DESK-9.

## The agent's calls of the app's tools

### DESKTOP-TOOLS-01 The browser and computer tools, answered by the window

- **Milestone:** M1 (answered by the new UI in the desktop app), M4 (answered by the desktop app's main process, with the window hidden, S4-1).
- **What is sent, and when:** Trebell Native's calls of the app's browser and computer tools come to the window that sent the turn as `item/tool/call` (WIRE-REQUEST-01), and the new UI answers them as the classic window does, with the same content, so the model reads the same answers:
  - the browser tools (`trebell_browser`: open, back, forward, reload, snapshot, runtime, click, type, set_viewport, screenshot) drive the desktop's Agent Browser window through the bridge, and a screenshot answers the picture with its address, title and size;
  - the computer tools (`trebell_computer`) on Windows: a screenshot in any access level, answered with the picture and the display's position and scale; moving the mouse, clicking, scrolling, typing and pressing keys only when the calling thread's own access level is Full access, which the call carries (`trebellAccess`, S1-13), never the composer's;
  - a refusal for each tool the window cannot run: the browser tools outside the desktop app ("Agent browser is only available in the desktop app."), the computer tools outside the Windows desktop app ("Computer use is only available in the Windows desktop app."), mouse and keyboard control below Full access ("Desktop mouse and keyboard control requires Full access mode."), and an unknown tool by its name.

  The submit's `desktopTools` says what this window can answer, so a new thread is given only the tool groups the window can answer (WW-NEW-2). From M3 the server also leaves out a group the person switched off, for this computer or for the project, and answers a call of it itself with the refusal of a window without the desktop app (S3-13, SETTINGS-ACCESS-01).
- **States:** asked / answered / refused.
- **Data:** the call, `{threadId, turnId, callId, namespace, tool, arguments, trebellAccess}` (`src/agent-relay.mjs:1541`; WIRE-REQUEST-01; S1-13); the classic's answers and refusals (`answerToolCall`, `ui/src/turn-support.js:42-83`), the answer `{contentItems, success}`, a failure's text as a failure (`:43-47`); the content shaped by the shared tool catalog (`sharedToolResponseContent`, `src/shared-tool-catalog.mjs:113`); the bridge's `browser.*` and `computer.*` (`desktop/preload.cjs:30-36`, `:72-95`); where computer control is offered (`desktopBridgeToolAvailability`, `ui/src/desktop-tool-availability.js:1-6`); a browser receipt recorded as evidence by the server from the answer (WW-TOOL-6).
- **Rules:**
  - The answers' words and content are the classic's, so the model reads the same: the refusals above are sent as they are and are not strings of the UI.
  - The access level is the calling thread's, from the call itself (PRIN-THIN-01).
  - Each call is answered once, on the socket it came on; a call the window cannot run is refused at once, never left waiting.
  - A call that comes before the tools' code has loaded waits for it, and calls keep their order. When that code cannot load, the call runs nothing and is refused in the classic's words: "Part of Trebell could not load. Reload Trebell to get it back." (LEDGER-PERF-10)
  - The pull request link and delegation calls never reach a window: the server answers them for the calling thread (S1-13).
  - From M4 the main process answers the browser's tools on the pages of BROWSER-TAB-01, by BROWSER-TOOLS-01's rules, for every turn that a window of the new UI sent. A turn a classic window sent stays that window's. The road carries three things beside the call: the thread and, for a helper, the thread that started it; the folder's environment; and a question before the approval, what a name such as `e7` stands for in the page the thread has in hand, answered with its role, its name, the page's title and its site.
- **Example:** WIRE-REQUEST-01's, a click from a Supervised thread refused.
- **Checks:**
  - a. Given a Supervised thread running in the background while the composer shows Full access for another thread, when its agent calls the computer tool to click, then the new UI answers `success:false` with the Full access reason, and the bridge stub records no click (PRIN-THIN-01 check a).
  - b. Given a Full access thread on Windows, when its agent clicks, then the bridge stub records the click and the answer is `success:true`.
  - c. Given a browser tab, when a browser tool is called, then the answer is `success:false` with "Agent browser is only available in the desktop app."
  - d. Given a browser tab, then the submit's `desktopTools` is `{browser:false, computer:false}`; given the desktop app on Windows, `{browser:true, computer:true}`.
  - e. Given two browser calls before the tools' code has loaded, when it loads, then both run in their order and are answered; when it cannot load, then both are refused with those words, neither runs, and the window goes on.
  - f. Given `agentBrowser` false and a Codex thread started before that, when its agent calls `trebell_browser`, then no window gets the call and the answer is `success:false` with "Agent browser is only available in the desktop app."
- **Test hooks:** schemas `toolCallParams`, `toolCallResult`; the e2e bridge stub records each browser and computer call and its answer.
- **Sources:** `ui/src/turn-support.js:42-83`; `src/shared-tool-catalog.mjs:113`; `desktop/preload.cjs:30-36`, `:72-95`; `ui/src/desktop-tool-availability.js:1-6`; WW-TOOL-1 to WW-TOOL-11, WW-NEW-2; LEDGER-DESK-8, LEDGER-DESK-11.

## Later

- **M2:** the Labs switch in the classic UI's Settings and "Back to classic" through it (the main process's choice).
- **M3:** 09-settings: running on with the window closed and starting at sign-in, window pictures and their key (SETTINGS-DESKTOP-01), the system's region and whether it is on battery or locked (S3-19), updates and their notice (SETTINGS-ABOUT-01).
- **M4:** notifications that open their thread (S4-5); zoom keys and Ctrl+wheel (LEDGER-DESK-4); Open in an editor (LEDGER-DESK-6); SnapShots and screenshots into the draft; the browser and computer tools answered by the main process with the window hidden (S4-1). The Agent Browser's own panel and the sign-ins brought into Trebell's browser are 21-browser's. That chapter asks these of the items to come:
  - the tray: while the new UI is loaded there is no window of the agent's own, so "Open Agent Browser" (`trayMenuTemplate`, `desktop/main.mjs:175-182` as of `e903109f`) opens Trebell Code on Browser, or goes;
  - DESKTOP-START-01: quitting asks once for all pages with work that is not saved, naming them (BROWSER-ALLOW-01);
  - DESKTOP-ZOOM-01: the zoom keys and Ctrl with the wheel act on a page while the keyboard, or the pointer for the wheel, is in it, and on the window elsewhere and under a dialog or the palette (BROWSER-ADDRESS-01, LEDGER-PANEL-161);
  - DESKTOP-MENU-01: its menu opens on a page too, with the entries of BROWSER-TAB-01's table on top; Cut, Copy, Paste, Paste as plain text and Select all are its strings;
  - DESKTOP-WINDOWS-01: a page shows in one window at a time (BROWSER-TAB-01).
- **M5:** the new UI as the desktop app's default (S5-1).

## The ledger's M1 rows this chapter carries

The desktop area (DESK) has no row of M1: its rows are carried from M4, and LEDGER-DESK-3 and LEDGER-DESK-10 by LAYOUT-HEADER-01 in M1. These items carry desktop rows early: DESKTOP-NOTIFY-01 the texts of LEDGER-DESK-9's notifications for the events the feed names, and DESKTOP-TOOLS-01 the answers of LEDGER-DESK-8 and LEDGER-DESK-11.
