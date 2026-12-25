# 12 Desktop

What the desktop app does for the new UI: which UI its window loads and how the person gets back to the classic one, how it starts and closes, its windows and their zoom, the menu of the right mouse button, running on with the window closed, the alerts, updates, pictures of windows, links and files that open Trebell Code, the `trebell` command and programs from outside, and the agent's calls of the app's browser and computer tools. The window's own controls (Minimize, Maximize or Restore, Close) and the header as the frameless window's drag region are 01-layout's (LAYOUT-HEADER-01). What happens when something breaks is 23-recovery's. Its words are in `strings.md` under `desktop.*`, `update.*` and `settings.*`.

In M1 the new UI is reached in the desktop app only through the developer switch; the classic UI stays the app's default. A browser tab picks its UI by its address: `/` is the classic UI and `/next/` the new one.

The items of M4 use these parts as they are, by their ids: a setting's row (SETTINGS-ROW-01), a slow action (SETTINGS-JOB-01), a question (COMPONENT-DIALOG-01), a menu (COMPONENT-MENU-01), a chip (COMPOSER-CHIP-01), why a thing is off (PANEL-TABS-01). `Mod` is Ctrl, or Cmd on macOS. "The main process" is the desktop app's own process, `desktop/main.mjs`, "the server" Trebell Code's server, which from M4 on runs in a process of its own beside it (PERF-P12). "The small icon" stands beside the clock, on macOS in the menu bar.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`, and those of its M4 items and M4 parts as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): The items of step 4: DESKTOP-START-01, DESKTOP-WINDOW-01, DESKTOP-ZOOM-01, DESKTOP-WINDOWS-01, DESKTOP-MENU-01, DESKTOP-KEEP-01, DESKTOP-UPDATE-01, DESKTOP-PICTURES-01, DESKTOP-LINKS-01, DESKTOP-FILES-01, DESKTOP-COMMAND-01 and DESKTOP-OUTSIDE-01. DESKTOP-NOTIFY-01: an alert opens its thread, stays, is taken back once the thread was seen and is counted on the icon; a small notice inside the window; an alert from a browser tab; which events of step 4 call. DESKTOP-TOOLS-01: the road between the server and the main process (S4-1). DESKTOP-WATCH-01: the watch begins as the window loads the UI. "Later" gave each of its lines for M4 to its item. Reason: the second half of the spec of step 4.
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

- **Milestone:** M1, M4 (from when the 15 seconds count).
- **What the person sees:** with the new UI chosen, the desktop app watches its start. When the new UI's page has not drawn its first frame 15 s after the window began to load it, or its load fails (the server cannot serve `/next/`), or the page's process goes away before it has drawn, the app loads the classic UI in the same window instead, for that start only, and writes why in its log: the kept choice stays the new UI, so the next start tries it again. The person is in the classic UI and can work on at once. A page that drew its error screen or its startup failure has drawn: those offer their own way back.
- **States:** watching / drawn (the watch ends) / given up (the classic loaded).
- **Data:** the window's load and its page's process (`webContents`, `desktop/main.mjs:900-921`); the page says it has drawn once, after its first frame, through the bridge's `ui.drawn()` (S1-14); the time, 15 s, which `TREBELL_UI_WATCHDOG_MS` sets for tests; the app's log (`console.error` in the main process, where a failed start of the window is logged too, `desktop/main.mjs:1050-1052`).
- **Rules:**
  - The watch runs only for the new UI and only until its first frame: once drawn, a later break is the error screen's (LAYOUT-ERROR-01).
  - The watch never changes the kept choice: only a person's own choice does (the developer switch, `--classic-ui`, and the ways back of DESKTOP-BACK-01).
  - The classic UI says nothing of it in M1, as the classic changes only through its listed fixes; the log says which of the three cases happened.
  - The watch never runs in a browser tab.
  - From M4 the window stands before the server does and shows the start page first (DESKTOP-START-01). The 15 s begin as the window begins to load the UI, so a slow start of the server never counts as a UI that does not draw. A page that goes away after it has drawn is RECOVERY-WINDOW-01's.
- **Checks:**
  - a. Given a hidden window with the new UI chosen and a `/next/` page that never says it has drawn, with `TREBELL_UI_WATCHDOG_MS` 2000, then 2 s after the load the window loads `/`, the kept choice is still the new UI, and the log names the missed first frame; the next start loads `/next/` again.
  - b. Given the GUI server answering `/next/` with an error, then the window loads `/` at once.
  - c. Given a new UI that draws its first frame in 1 s, then after 20 s the window still shows `/next/`.
- **Test hooks:** the desktop test reads the window's address, `desktop-prefs.json` and the main process's log.
- **Sources:** `desktop/main.mjs:900-921`, `:1050-1052`; LAYOUT-ERROR-01; DESKTOP-BACK-01; S1-14.

## Starting, closing and the window

### DESKTOP-START-01 Starting and closing

- **Milestone:** M4.
- **What the person sees:** a press on Trebell Code's icon brings its window at once, in its place and in the colours of the look it had last, with Trebell's mark. From half a second on one line under the mark says what it waits for:

  | `wait` | The line |
  |---|---|
  | `server` | Starting |
  | `shell` | Reading your shell's settings (macOS and Linux) |
  | `last` | Waiting until the last Trebell Code has closed |
  | `copy` | Keeping a copy of your threads first, with its share (RECOVERY-START-01) |
  | `data` | Bringing your threads up to date, with its share (RECOVERY-START-01) |

  After 10 s it goes on with "This takes longer than usual." and "Open the log" (RECOVERY-LOG-01). Then the UI is drawn in the same window, on the same ground, with no flash between. A start that fails says why in the same place (RECOVERY-START-01).

  **Started once more** while it runs, Trebell Code comes to the front, also from behind the small icon. Started while the last one still closes, it shows its window at once, waits until the other is gone, and starts.

  **Closing the window** leaves everything running behind the small icon where "Keep Trebell Code running when its window is closed" is on (DESKTOP-KEEP-01). Else closing the last window quits. Quitting asks first when something would end with it that is not done:

  | It lists | For example |
  |---|---|
  | threads whose agent works, its helpers too | Fix the parser, Codex |
  | what runs in the background and in terminals (AGENTS-BACKGROUND-01, TERMINAL-DRAWER-01) | npm run dev, in Terminal 2 |
  | slow actions (SETTINGS-JOB-01) | Cloning parser, 42% |
  | pages with words of the person's in them that are not sent (BROWSER-ALLOW-01) | Shop, admin |
  | what a full disk kept from being written (RECOVERY-ROOM-01) | 4.2 MB of what your agents wrote could not be kept, since the disk H: is full. It is lost when Trebell Code closes. |

  "Quit Trebell Code?" stands over them, and under them what becomes of the threads: that they go on when Trebell Code runs again, or stay stopped, as `general.continue` says. The buttons are "Leave it running", which has the keyboard, "Close the window only", with which all of it goes on behind the small icon, and "Quit". On macOS Cmd+Q quits only when it is held for a second or pressed twice within two seconds: after one press "Hold ⌘Q to quit" stands over the window for two seconds.

  After Quit the windows go at once. What has to end does so behind them, within 15 seconds (RECOVERY-END-01).
- **States:** starting, with `wait` / starting for long / failed / running / asking / closing.
- **Data:** today no window is made before the server is up (`openWindow`, `desktop/main.mjs:884-889`), so a click is followed by nothing for seconds. A second start is handed to the app that holds the lock, also while that one is leaving, where it opens nothing (`app.requestSingleInstanceLock`, `second-instance`, `:962-983`; `before-quit`, `:1103-1114`). Quitting and closing never ask (`windowRef.on("close")`, `:935-937`). How long a start takes is measured already (`scripts/perf/electron.mjs`).

  S4-133:
  - **The start page** is a file of the desktop app, `desktop/start.html`, drawn without the server, with a small bridge of its own: `trebellStart.onShow(handler)` ← `{"state":"starting","wait":"data","percent":42}`, `trebellStart.act({"do":"log"})` for its buttons, whose names are RECOVERY-START-01's, and `trebellStart.control("minimize"|"maximize"|"close")`. Its colours come from `desktop-prefs.json`, `look` `{"mode":"dark","canvas":"#1b1a18","text":"#e9e5dd","quiet":"#a39d92","line":"#3a3733"}`, which the new UI hands over whenever it applies its look (`trebellDesktop.ui.look(…)`). Without them it is Trebell's dark one, or its light one where the computer is light.
  - The server's process tells the main process how far it is (PERF-P12): `{"starting":{"wait":"data","percent":42}}`, then `{"ready":{"url":"http://127.0.0.1:3210"}}`.
  - **A start while the last one closes:** as it begins to close, the app writes `instance.json` in its user data folder, `{"pid":4102,"startedAtMs":1766549000000,"closing":true}`. A start that does not get the lock and finds that shows the start page from a folder of its own under the temporary files, looks four times a second whether that process is gone, then starts itself anew and ends. Without `closing` it hands its arguments over and ends, as today.
  - **The question:** before a quit the main process asks the server and its own pages what would end, and hands it to the window used last. `held` is null, or what a full disk kept from being written, `{"bytes":4200000,"disk":"H:"}`:

    ```
    → GET /api/closing
    ← {"turns":[{"threadId":"th-41","title":"Fix the parser","harness":"codex"}],"background":[{"id":"bg-9","name":"npm run dev","threadId":"th-41","terminal":null}],
       "terminals":[{"id":"tm-7","name":"Terminal 2","program":"npm run dev","threadId":"th-41"}],"jobs":[{"id":"job-81","kind":"project.clone","name":"parser","percent":42}],"held":null,"goOn":false}
    trebellDesktop.quit.onAsk(handler)      ← {"id":"q-3","ends":{…the answer above…,"pages":[{"id":"pg-12","title":"Shop, admin"}]}}
    trebellDesktop.quit.answer("q-3","quit")   or "window", or "stay"
    trebellDesktop.quit.onHold(handler)     ← {"holding":true}   macOS, for the line over the window
    ```

  - The code of the main process and of the server is kept compiled between two starts (`module.enableCompileCache`, in the app's user data folder), and the window's scripts keep theirs from the first load on (`v8CacheOptions` `bypassHeatCheck`), so later starts are quicker than the first of a version.
- **Rules:**
  - The start page needs nothing but its own file: no server, no font and no code that is loaded later.
  - What is asked for while Trebell Code starts, by a link, a file or the command (DESKTOP-LINKS-01, DESKTOP-FILES-01, DESKTOP-COMMAND-01), is done once the UI stands, in the order it came.
  - Started with the computer (`--background`) it shows no window. A start that then fails brings the window all the same.
  - It asks while "Quitting while agents work" is on (`general.askFirst`, `quit`). Pages with words that are not sent and what a full disk kept from being written are asked about with that switch off too, and are then all that is listed. A web server alone, a terminal that waits for a command and a turn that only waits for the person are no reason to ask; where something else is, they are listed with it.
  - Five of a kind are named, then "3 more".
  - It never asks when the computer shuts down or the person signs out of it, when an update goes in that was asked about (DESKTOP-UPDATE-01), and when one of several windows closes.
  - "Close the window only" is for this time and changes no setting. It is not there when the question came from the small icon's Quit with no window open; the window is shown for the question.
  - The classic UI quits without a question, as today. A page that does not answer within two seconds, or that is gone, leaves the question to the system's own box with the same words.
  - Drafts and words that wait are in the browser's storage (COMPOSER-DRAFT-01, PANEL-MEMORY-01) and are not asked about.
  - A quit that hangs is over after 15 seconds, and what is left is ended by the system. A press on the icon meanwhile starts anew as above.
  - Measured on the test machine with a home of 1,000 threads, as the middle of five: the start page's first frame within 500 ms of the start, the list of threads within 2.5 s, a second start no slower than the first, and with nothing at work the process gone within 2 s of Quit.
  - A screen reader hears the line as it changes, and the question by its heading, its list and its buttons. The question stands in one column at 480 px.
- **Checks:**
  - a. Given a server that takes 4 s to start, then the window is there within 500 ms with Trebell's mark, "Starting" stands under it from half a second on, and the UI takes its place in the same window; given a light look the last time, then its first frame is light.
  - b. Given Trebell Code quit while a scripted harness takes 5 s to end, and started again after 1 s, then a window reads "Waiting until the last Trebell Code has closed", and the UI stands within 3 s of the first one's end.
  - c. Given the window hidden behind the small icon, when Trebell Code is started again, then that window is in front, and no second one was made.
  - d. Given a Codex turn at work and `npm run dev` in a terminal, with `desktop.keep` off, when the window's Close is pressed, then the question names both, Escape leaves everything as it was, "Close the window only" hides the window while the turn goes on, and "Quit" ends both.
  - e. Given nothing at work, then Close quits with no question; given a page with a half-filled form alone and the switch off, then the question lists that page alone.
  - f. Given macOS and Cmd+Q pressed once for 100 ms, then nothing quits and the line shows; pressed twice within two seconds, or held for one, it quits, asking first where the table says so.
  - g. Given a shutdown of the computer with a turn at work, then no question holds it up.
  - h. Given a window whose page hangs, when Quit is picked from the small icon's menu, then the system's box asks after two seconds.
  - i. Given a start with `H:\work\parser` as its argument and a server that takes 4 s, then the folder opens once the UI stands.
  - j. Given a full disk, 4 MB of an agent's words held and "Quitting while agents work" off, when Quit is picked, then the question says how much is lost; given room again, then it is written and Quit asks nothing.
- **Test hooks:** `data-tb="start.page"` with `data-tb-wait="server|shell|last|copy|data"`, `data-tb-state="starting|long|failed"` and `data-tb-percent`; `data-tb="start.log"`; `data-tb="dialog.quit"` with `data-tb="dialog.confirm"`, `data-tb="dialog.cancel"` and `data-tb="quit.windowOnly"`; `data-tb="quit.entry"` with `data-tb-what="turn|background|terminal|job|page|held"`; `data-tb="quit.hold"`; schema `closingResult`; the desktop tests start the app hidden, with a scripted server and a scripted end.
- **Sources:** `desktop/main.mjs:826-984`, `:1078-1114`; `desktop/ui-start.mjs:1-57`; `scripts/perf/electron.mjs`; SETTINGS-ASK-01; COMPONENT-DIALOG-01; RECOVERY-START-01; RECOVERY-END-01.

### DESKTOP-WINDOW-01 The window

- **Milestone:** M4.
- **What the person sees:** the window opens where it was closed: on the same screen, in the same place, at the same size, and filling the screen if it did. When that screen is gone it opens on the one there is, as large as fits. The first time it is 1600 by 980 points, or what the screen has room for, in the middle of the main one.

  It gets as small as 480 by 480 points, so that it stands beside an editor or a browser; what gives way is LAYOUT-NARROW-01's. F11 (`fullScreen`; Ctrl+Cmd+F on macOS) fills the whole screen, the taskbar too, and F11 again, or "Leave the whole screen" in the place of Maximize, brings back what was before.

  Its own controls and the header that drags it are LAYOUT-HEADER-01's.
- **States:** ordinary / filling the screen (maximized) / the whole screen / minimized / hidden behind the small icon.
- **Data:** today every start makes a window of 1600 by 980 points on the main screen that gets no smaller than 1180 by 720 (`desktop/main.mjs:889-898`). It has no menu, and F11 does nothing (`windowRef.removeMenu()`, `:907`). S4-130 keeps the place in `desktop-prefs.json`:

  ```
  "window":{"screen":{"id":"2528732444","width":2560,"height":1440,"scale":1.25},"x":1810,"y":0,"width":750,"height":1392,"state":"normal"}
  trebellDesktop.window.fullScreen(true)        → {"fullScreen":true}
  trebellDesktop.window.onFullScreen(handler)   ← true or false
  ```

  `state` is `normal`, `maximized` or `fullScreen`; the four numbers are points in the screen's own room and hold for `normal`, so that a window that filled the screen goes back to the size it had. It is written once the window has stood still for half a second, and as it closes.
- **Rules:**
  - The place is taken when at least 120 points of the header's width and all of its height lie on a screen; else the window is moved onto the nearest one, and made smaller only as far as it must.
  - The size is in points, so a screen with another scale shows it as large as before. A window that was minimized opens as it was before that.
  - It stands in its place, at its size and filling the screen before it is first shown: nothing jumps.
  - While the classic UI is loaded the window gets no smaller than 1180 by 720 points, as today, and grows to that when the classic is loaded into a smaller one.
  - With a zoom over 100% the least size grows with it, as far as the screen has room, so that 480 of the UI's own pixels are always there (DESKTOP-ZOOM-01).
  - The whole screen is for the window that has the keyboard. Escape does not leave it, as it has its own order (KEYS-LAYER-01). In the whole screen a double click on the header does nothing and nothing drags the window. A video that fills the screen is CONV-VIEWER-01's and leaves this as it is.
  - What Trebell Code's own page may use of the computer is asked for by a press and given to its main frame alone: the microphone (COMPOSER-DICTATE-01), writing to the clipboard, filling the screen with a video. On macOS the system asks for the microphone as well. All else is refused, and a frame in the page gets nothing (CONV-EMBED-01). Today every request of it is granted, as nothing answers them.
- **Checks:**
  - a. Given the window moved to the second screen and made 750 by 1392, when Trebell Code is started again, then it stands there at that size in its first frame; given it maximized there, then it opens so, and Restore gives 750 by 1392.
  - b. Given that screen unplugged, then the window opens wholly on the one there is; given the screen back at the next start, then where it was then.
  - c. Given a stored place of which 60 points of the header would be on a screen, then the window is moved in; given `"width":"wide"` or no JSON at all, then it opens as the first time and the file is left as it was.
  - d. Given the window pulled as small as it goes, then it is 480 by 480 points and nothing scrolls the page; at a zoom of 150%, 720 by 720.
  - e. Given F11, then the taskbar is covered and the third control reads "Leave the whole screen"; F11 again brings back the same place and size.
  - f. Given the classic UI loaded into a window of 600 by 700, then the window is 1180 by 720.
  - g. Given a page of a small app that asks for the microphone, then it is refused, and nobody was asked.
- **Test hooks:** `data-tb="header.window"` with `data-tb-control="minimize|maximize|close|leaveFullScreen"`; `data-tb-shortcut="fullScreen"`; the desktop tests read `desktop-prefs.json` and the window's bounds.
- **Sources:** `desktop/main.mjs:889-941`; `desktop/preload.cjs:10-19`; `desktop/desktop-prefs.mjs:1-22`; `ui/src/styles.css:17`; LAYOUT-HEADER-01; LAYOUT-NARROW-01; KEYS-TABLE-02; LEDGER-DESK-3, LEDGER-DESK-10.

### DESKTOP-ZOOM-01 Everything larger or smaller

- **Milestone:** M4 (the classic UI has it today).
- **What the person sees:** Mod+= makes everything in the window larger, Mod+- smaller, Mod+0 brings 100% back, and Ctrl with the wheel, Cmd on macOS, does the same a notch at a time, in steps of 10% from 70% to 250%. At the window's foot the size shows for a second and a half: "110%", with "Put back" while it is another than 100%. The size stays for the next start. All windows of Trebell Code have the same one.

  Over a page of Browser the wheel, and the three keys while the keyboard is in the page, change the size of that page alone (BROWSER-ADDRESS-01).
- **States:** 70% to 250% / at its largest / at its smallest.
- **Data:** the desktop's zoom: the keys (`installMainZoomControls`, `desktop/main.mjs:107-131`), the step and the limits (`:50-52`), what is kept (`zoomFactor` in `desktop-prefs.json`, `:94-105`), the bridge (`desktop/preload.cjs:43-48`). The classic takes the wheel in its page (`ui/src/App.jsx:2107-2122`). S4-130: for the new UI the main process takes the wheel itself (`zoom-changed`), tells every window (`trebellDesktop.zoom.onChanged(handler)` ← `{"factor":1.1}`), and `zoom.previewKeys` is the classic's alone.
- **Rules:**
  - Each notch and each press goes one step from the size that holds then, whatever changed it last, and none is lost when they come quickly (LEDGER-DESK-4).
  - The keys are the window's also while the keyboard is in a terminal, and the wheel over a terminal changes the window's size, not the terminal's text (TERMINAL-KEYS-01). Under a dialog, a menu or the palette both are the window's, also where a page of Browser lies behind (LEDGER-PANEL-161).
  - They are no commands of KEYS-TABLE-02 and stand in no list. A rule of the person's that takes one of the three keys runs its command there.
  - The row being read stays in its place while the size changes (CONV-SCROLL-01).
  - In a browser tab the browser has a zoom of its own, and the UI touches neither the keys nor the wheel.
  - Text sizes are SETTINGS-TYPE-01's: they change what is written, this changes the window as a whole.
- **Checks:**
  - a. Given Ctrl with the wheel, three notches up, then the window is at 130%, and after a restart too; given Ctrl+0 and one notch down, then 90% (LEDGER-DESK-4).
  - b. Given ten notches within 100 ms from 100%, then 200%.
  - c. Given 250% and Mod+=, then it stays, and the line reads "250%, the largest".
  - d. Given a page of Browser with the pointer over it, then a notch changes the page and not the window; given the palette open over it, then the window.
  - e. Given two windows, when one goes to 120%, then so does the other.
- **Test hooks:** `data-tb="toast.zoom"` with `data-tb-percent` and `data-tb="toast.zoomBack"`; the desktop tests read `zoom.get()`.
- **Sources:** `desktop/main.mjs:50-131`; `desktop/preload.cjs:43-48`; `ui/src/App.jsx:2107-2122`; BROWSER-ADDRESS-01; TERMINAL-KEYS-01; KEYS-TABLE-02; LEDGER-DESK-4.

### DESKTOP-WINDOWS-01 A thread in a window of its own

- **Milestone:** M4 (the desktop app).
- **What the person sees:** "Open in a window of its own" in a thread's menu, at its row and at its title (SIDEBAR-MENU-01), moves the thread into a second window, for another screen or beside the first. That window holds the whole thread: its header, the conversation, the message box with its draft, its drawer and its right panel. It has no list of threads and no pages. Its header has "Bring it back" before the window's controls.

  In the main window the thread's row then has the mark of a window, "In a window of its own", and a press on it brings that window to the front. The main column shows what was there before, else the start screen.

  "Bring it back", in that window's header or in the thread's menu, shows the thread in the main window again, at the same place, with its draft and its panel, and closes its window. Closing the window only closes it: the thread is a row like the others, and its turn goes on.

  Up to eight can be open. After a restart they are there again, each in its place.
- **States:** in the main window / moving / in a window of its own / its window behind another, in front, minimized.
- **Data:** the desktop app has one window, and every answer and event of its bridge goes there (`windowRef`, `desktop/main.mjs:29`, `:889`). S4-131: the main process keeps a list of windows. What a window asks is answered to that window, what concerns all (updates, the region, the zoom) goes to all, and a picture that was taken goes to the one used last (DESKTOP-PICTURES-01). The address of such a window is `/next/window/<thread id>`, a route beside `/next/thread/<thread id>` (`ui-next/src/router/routes.ts:23-41`).

  ```
  trebellDesktop.windows.list()                              → {"windows":[{"window":"w-1","main":true,"threadId":null},{"window":"w-2","main":false,"threadId":"th-41"}],"this":"w-1"}
  trebellDesktop.windows.open({"threadId":"th-41"})          → {"window":"w-2"}   or {"window":null,"why":"too-many"}
  trebellDesktop.windows.show("w-2",{"threadId":"th-41"})    brings it to the front, on that thread
  trebellDesktop.windows.back("w-2")                         the main window shows its thread, and it closes
  trebellDesktop.windows.onChanged(handler)                  ← the list
  trebellDesktop.windows.onGo(handler)                       ← {"route":"thread/th-41"}   another window asks this one to show something
  ```

  `desktop-prefs.json` keeps them as `windows`, a list of `{"threadId","at","screen","x","y","width","height","state"}` in the form of DESKTOP-WINDOW-01, the places of the last 50 threads too.
- **Rules:**
  - Within the desktop app a thread shows in one window at a time. Whatever leads to it (its row, the palette, a link, an alert, Back) brings its window to the front. A browser tab may show it besides.
  - The first time the window is 900 by 900 points beside the main one, where there is room, later as it was left. It gets as small as the main one and gives way as that does (LAYOUT-NARROW-01).
  - What such a window does not have opens in the main one, which comes to the front with it: Settings, Usage, a page, another thread, a new thread. The palette and the keys are there as everywhere, and the commands of the list act on its thread.
  - The draft, the place in the conversation, what is open in the panel and the terminals are the thread's own and go along (COMPOSER-DRAFT-01, CONV-SCROLL-04, PANEL-MEMORY-01). The panel's width is the same in all windows, open or closed is each window's own. A page of Browser shows in one window at a time (BROWSER-TAB-01), a terminal can show in both (TERMINAL-DRAWER-01).
  - An approval, a question or a form of the thread shows in its window. The main window's row says that it waits.
  - Its title for the taskbar is the thread's, "(1) Fix the parser" while it waits for the person. All windows stand under one icon.
  - Archiving or deleting the thread closes its window. The main window has the toast, for an archived one with its Undo. A thread that is gone when the windows come back opens none.
  - Moving a thread sends nothing to its agent. Where the window cannot be opened, the thread stays where it is, and the row's menu says why.
  - The notices of the app (an update, a computer that runs low) stand in the main window alone, the connection's in each.
  - With the main window closed and another open, Trebell Code runs on, and closing the last one is what quits (DESKTOP-START-01).
  - In a browser tab the entry is off: "This works in the desktop app." The address of such a window opens its thread there as `/next/thread/<thread id>` does.
  - The window opens within 500 ms of the press, with the conversation drawn within 300 ms more. A window whose thread does nothing asks nothing (PERF-P6).
- **Checks:**
  - a. Given a thread at work with "Look at" in its message box and Diff open, when it is opened in a window of its own, then that window streams on with "Look at" and Diff in it, the main window shows what was there before, and the row has its mark; "Bring it back" shows it in the main window with the same row at the lane's top.
  - b. Given its row pressed, or its alert, or the thread picked in the palette, then its window comes to the front and nothing of the thread shows in the main one.
  - c. Given three such windows on two screens and a restart, then all three stand where they stood; given one thread deleted by a browser tab meanwhile, then two do.
  - d. Given Ctrl+N or Ctrl+, in such a window, then the main window comes to the front with the start screen or with Settings, and the thread's window stays as it is.
  - e. Given a page of Browser that shows there and the thread brought back, then the page is in the main window's panel as it was.
  - f. Given the window closed while a turn runs, then the turn goes on, and the row has its working mark and no mark of a window.
  - g. Given eight open, then a ninth is refused with "Eight windows are open already. Close one first."
  - h. Given a scripted turn with an approval, then its card is in the thread's window, and the main window's title counts it.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action="window|bringBack"`; `data-tb="sidebar.row"` with `data-tb-window="own"`; `data-tb="header.bringBack"`; `data-tb-window` on the root element, `main` or `own`; the desktop tests open two hidden windows and read each one's address.
- **Sources:** `desktop/main.mjs:29`, `:889`; `ui-next/src/router/router.ts:1-60`; `ui-next/src/router/routes.ts:23-41`; SIDEBAR-MENU-01; BROWSER-TAB-01; PANEL-MEMORY-01; WIRE-REQUEST-01.

### DESKTOP-MENU-01 The right mouse button, and spelling

- **Milestone:** M4 (the desktop app).
- **What the person sees:** the right mouse button, Shift+F10 or the menu key opens a menu for what lies under it:

  | On | Entries, in this order |
  |---|---|
  | a word that is spelled wrong, in a field | up to five words in its place, or "No word like it"; "Add “{word}” to your dictionary" |
  | a field | Undo, Redo; Cut, Copy, Paste, Paste as plain text; Select all |
  | marked words | Copy; "Add to the message" where they can go along (CONV-QUOTE-01); "Search the web for “{words}”"; Select all |
  | a link | Open; Copy link address; Copy its words |
  | a picture | Copy picture; Save picture; Add to the message |

  What has a menu of its own keeps it, and these stand under its entries, but for one that would do the same twice: a file (FILES-MENU-01), a link in a text (CONV-LINKS-01), a picture in the viewer (CONV-VIEWER-01). On a page of Browser the entries are those of BROWSER-TAB-01's table, and in a field there the words for a wrong one, Undo and Redo as well. A thread's row, a project and a terminal have theirs alone (SIDEBAR-MENU-01, PROJECT-MENU-01, TERMINAL-KEYS-01). A formula adds "Copy the formula" (CONV-TEXT-05). Where nothing can be done, no menu opens.

  A word that is spelled wrong is underlined as it is written, in the languages the computer uses.

  **On macOS** the bar at the top of the screen has menus: Trebell Code, File, Edit, View, Window and Help. Each entry is a command and shows the key the person gave it.
- **States:** closed / open / with words for a wrong one, or none.
- **Data:** outside the list of threads the right mouse button does nothing today (`desktop/main.mjs:889-907`; `ui-next/src/sidebar/SidebarRow.tsx:130`), and wrong words are underlined with no help. On macOS the shell's own default menu stands there, whose keys (Cmd+W, Cmd+R, Cmd+N) win over the window's. S4-132:

  ```
  trebellDesktop.menu.onAsked(handler)  ← {"x":512,"y":300,"kind":"field","words":"","wrong":"offsts","better":["offsets","offset"],
                                           "can":{"undo":true,"redo":false,"cut":false,"copy":false,"paste":true,"all":true},"link":null,"picture":null}
  trebellDesktop.menu.act({"do":"replace","word":"offsets"})     also learn, undo, redo, cut, copy, paste, pastePlain, all, copyPicture, savePicture
  trebellDesktop.menu.bar([{"menu":"view","entries":[{"command":"sidebarToggle","name":"Hide the sidebar","key":"Ctrl+B","on":true}]}])
  trebellDesktop.menu.onCommand(handler)  ← {"command":"sidebarToggle"}
  ```

  The main process says what lies there (the `context-menu` event of the page), the window draws the menu as any other (COMPONENT-MENU-01), and the main process does what the page alone cannot. Asked for in a page of Browser it has `page`, the page's ID, and `act` is given that too. The languages are those the system prefers, as far as there is a word list for them. On Windows and Linux Chromium loads a list from its own place the first time a language is used and keeps it; macOS has its own. `settings.about.leaves.versions` says so (SETTINGS-REPORT-01).
- **Rules:**
  - The menu is the same whether it was opened by the mouse, by Shift+F10 at the caret or by the menu key. Escape closes it and gives the keyboard back.
  - The marked words stay marked while it is open. A press on a word that is not marked marks nothing.
  - Paste brings what the clipboard has as COMPOSER-PASTE-01 does in the message box; "Paste as plain text" leaves the look, files and pictures out.
  - "Search the web for" takes the first 100 characters and opens as a web link does (`browser.links`, CONV-LINKS-01).
  - "Copy picture" puts the picture itself on the clipboard, "Save picture" asks where (`files.save`, FILES-MENU-01).
  - In a page of a reply and in a small app (CONV-EMBED-01, CONV-APP-01) there is Copy for marked words and a field's entries, and nothing else: no link of theirs is opened and no picture saved by it.
  - A word taken into the dictionary is known to the computer's own dictionary where the system has one, else to Trebell Code's, and is underlined no more.
  - Code, a path and an address in a field of the UI are not looked at for spelling: only fields for sentences are (the message box, remarks, comments, a commit's message, a goal).
  - On macOS an entry of the menu bar runs the command itself, with the key the person's rules give it, or none, and is off when the command is (KEYS-TABLE-02). Undo to Select all are the system's own there, since macOS gives a field these keys through that menu alone. On Windows and Linux the window has no menu bar, as today.
  - In a browser tab the browser's own menu stays, but for what has a menu of the UI's.
- **Checks:**
  - a. Given "offsts" typed in the message box on an English computer, when the right mouse button is pressed on it, then "offsets" stands first; picked, it takes the word's place, and Undo brings the old one back.
  - b. Given a German and an English language on the computer, then "Versatz" and "offset" are both right; given "Kestrelfix" added, then it is underlined no more, also after a restart.
  - c. Given marked words of a reply, then Copy, "Add to the message", the search and Select all stand there; given a link to `src/parser.js` in it, then the file's entries stand first.
  - d. Given a picture in a reply and "Copy picture", then the clipboard holds a picture that another program can paste.
  - e. Given an empty place of the lane, then no menu opens; given a terminal, then its own menu opens and none of these entries.
  - f. Given macOS and a rule that gives `newChat` Cmd+Alt+N, then File shows that key at New thread, Cmd+N does nothing, and Cmd+C copies from every field.
  - g. Given the keyboard in the message box and Shift+F10, then the menu opens at the caret with its first entry marked, and Escape goes back to the caret.
- **Test hooks:** `data-tb="context.menu"` with `data-tb-kind="word|field|words|link|picture"`; `data-tb="context.item"` with `data-tb-action="replace|learn|undo|redo|cut|copy|paste|pastePlain|all|add|search|open|copyLink|copyWords|copyPicture|savePicture"`; the e2e bridge stub sends `menu.onAsked` and records `menu.act`; schema none, as nothing of it is the server's.
- **Sources:** `desktop/main.mjs:889-907`; `ui-next/src/sidebar/SidebarRow.tsx:130`; COMPONENT-MENU-01; FILES-MENU-01; BROWSER-TAB-01; TERMINAL-KEYS-01; KEYS-TABLE-02.

### DESKTOP-KEEP-01 Running on, and a computer that stays awake

- **Milestone:** M3 (`desktop.keep`, SETTINGS-DESKTOP-01), M4 (the small icon's menu, staying awake).
- **What the person sees:** with "Keep Trebell Code running when its window is closed" on, a closed window leaves the agents, the timetable, the pages and the terminals at work behind the small icon. Its picture has a dot while a thread waits for the person, and its tooltip says how things stand, a line each: "Trebell Code", "2 agents work", "1 thread waits for you". A press on it shows the window. Its menu:

  | Entry | There | Does |
  |---|---|---|
  | "Fix the parser waits for you", three at most | while a thread waits | opens that thread |
  | "2 agents work", with their threads under it, ten at most | while one does | opens the thread picked |
  | Show Trebell Code | always | the window, as it was |
  | New thread | always | the window with a new draft |
  | Quit Trebell Code | always | quits, asking first as DESKTOP-START-01 says |

  **While an agent works the computer does not fall asleep,** with the window open, hidden or behind others. The screen goes dark as always, and closing the lid still sends a laptop to sleep. A minute after the last one is done the computer may sleep again. "Keep this computer awake while agents work" in Desktop turns this off (`desktop.awake`).
- **States:** the window open / closed, behind the small icon / started with the computer, without a window. Kept awake / not.
- **Data:** the small icon and its menu (`trayMenuTemplate`, `ensureTray`, `desktop/main.mjs:175-192`), started with the computer (`BACKGROUND_LOGIN_ARGS`, `:193-211`), the window that hides (`:935-937`). Nothing keeps the computer awake today: Windows sleeps when nobody touches it, and a long turn stops with it.

  S4-135: the server tells the main process what works and what waits, by the road of DESKTOP-TOOLS-01, whenever that changes: `{"work":{"threads":[{"threadId":"th-41","title":"Fix the parser"}],"count":2},"waits":[{"threadId":"th-52","title":"Write the docs"}],"awake":true}`. `awake` holds while `keepAwake` is on and something works; the main process then holds the computer (`powerSaveBlocker.start("prevent-app-suspension")`) and lets it go 60 seconds after it is false. The setting's row is in "The settings of M4 in this chapter".
- **Rules:**
  - At work are: a turn that runs, a helper's too; a command in the background whose end its agent is told of (AGENTS-BACKGROUND-01); a run of a task (SCHEDULE-RUN-01); a slow action (SETTINGS-JOB-01). A turn that waits for the person, a web server left running and a terminal are not, so a question asked at night does not keep the computer awake until morning.
  - A laptop on battery may sleep all the same: Windows ends such a request by itself some minutes after the screen went dark. The setting's sentence says so.
  - A task on the timetable wakes no computer that sleeps. What was due meanwhile is SCHEDULE-RUN-01's, and what a sleep cut off RECOVERY-NETWORK-01's.
  - The names of threads in the menu follow "Cover private details" and leave private threads out (SETTINGS-PRIVATE-01, SIDEBAR-PRIVATE-01). So do the dot and the number of those that wait, as the window's title does; the number of agents at work holds them, so that nobody quits over one.
  - While the new UI is loaded the agent has no browser window of its own, so "Open Agent Browser" is gone from the menu. With the classic UI loaded the menu is today's.
  - Switching it off while the window is closed shows the window. When the setting cannot be saved both the desktop and the switch go back, as SETTINGS-DESKTOP-01 says (LEDGER-DESK-7).
  - On Windows a second press of the right mouse button opens the menu, on macOS any press does. Without a place for small icons (some Linux desktops) the window is minimized instead of hidden, and the row says so: "This desktop has no place for small icons, so the window is minimized."
- **Checks:**
  - a. Given `desktop.keep` on and a turn at work, when the window is closed, then the turn goes on, the tooltip reads "Trebell Code" and "1 agent works", and an approval that comes puts "Fix the parser waits for you" in the menu, which opens the window on that thread.
  - b. Given a turn that runs, then the bridge between the server and the main process has `awake` true and the computer is held; 60 seconds after its end it is let go; given a next turn after 30, then it was held throughout.
  - c. Given a turn that waits for an approval and nothing else at work, then the computer is let go after a minute.
  - d. Given `keepAwake` false, then it is never held.
  - e. Given a bridge that fails to save the setting, then the switch, the small icon and the start entry are as before, and the row says why (LEDGER-DESK-7).
  - f. Given the classic UI loaded, then the menu has "Open Agent Browser", as today; given the new one, then it has not.
- **Test hooks:** `settings.row` with `data-tb-setting="desktop.keep"` and `"desktop.awake"`; the desktop tests read the small icon's entries (`__trebellTrayMenuTemplate`) and whether the computer is held; schema `desktopWork`.
- **Sources:** `desktop/main.mjs:175-211`, `:935-937`, `:996-997`, `:1078-1084`; SETTINGS-DESKTOP-01; AGENTS-BACKGROUND-01; SCHEDULE-TASK-01; LEDGER-DESK-7.

## Notifications

### DESKTOP-NOTIFY-01 What the desktop's notifications say

- **Milestone:** M1 (the texts, from the feed's events), M3 (silent, with the window's own sounds), M4 (an alert that opens its thread, stays, is taken back and is counted; the notice inside the window; an alert from a browser tab; the events of step 4, S4-5).
- **What the person sees:** one notification for each event that calls the person (PRIN-ATTENTION-01), saying what the thread needs and naming it:
  - an approval waiting: "Approval needed", then "{thread} is waiting for your approval." ("Fix the parser's offsets is waiting for your approval.");
  - a question waiting: "Question for you", then "{thread} is waiting for your answer.";
  - a form waiting: "Form waiting", then "{thread} is waiting for you to fill in a form.";
  - a turn finished: "Turn finished", then "{thread} finished its turn.";
  - a turn failed: "Turn failed", then "{thread} stopped with an error."

  Until M3 it sounds only when the person's sound setting is on. From M3 it makes no sound of its own: the window plays the person's (SETTINGS-ALERTS-01). A click on it brings the window back in M1, and opens the thread from M4. In a browser tab there is none until M4.

  **From M4 an alert leads to its thread.** A click on it brings the window that has the thread to the front (DESKTOP-WINDOWS-01) and shows the thread, an approval or a question with its card in view. It stays until it is clicked or closed, and goes by itself, from the system's list too, once its thread was seen or no longer waits. What happened while the window had no connection is told once it is back.

  **Inside the window,** while the person works in one thread, a small notice says the same of another: at the window's foot, where the Undo toast stands, its mark, "Write the docs is waiting for your answer." and "Open", which shows that thread. Two stand there at most, the newest below.

  **On Trebell Code's icon** a number says how many threads have news: those that wait for the person, that failed, or that finished and were not looked at.

  These are the events of step 4 beside the five above:

  | `what` | Title | Then |
  |---|---|---|
  | `approval`, `question`, `form`, of a helper (AGENTS-GIVE-01) | as above | Explore, a helper of Fix the parser, is waiting for your answer. |
  | `secret` (REQUEST-SECRET-01) | Private answer needed | Fix the parser is waiting for a password or a key. |
  | `denied`: Codex's own review refused a step and leaves it to the person | A step was refused | Fix the parser needs your decision. |
  | `limit` (CONV-LIMIT-01) | Usage limit reached | Fix the parser stopped. The 5-hour limit of Claude Code is used up until 17:20. Where it goes on by itself, that too |
  | `notGoneOn`, after a limit or a restart | It did not go on | Fix the parser could not go on by itself. |
  | `goalMet`; `goalStopped` (GOAL-RUN-01) | Goal met; Goal paused | Fix the parser has met its goal. Fix the parser does not go on with its goal. |
  | `comparison` (AGENTS-MODELS-01) | Comparison done | 3 models have answered “Fix the parser”. |
  | `task` (SCHEDULE-RUN-01) | the task's name | The run is done. The run failed. The run is waiting for you. |

  An alert of no thread's: a slow action the person started that took over a minute and ended while no window was in front, "Done: Bringing in chats." or "Not finished: Installing Codex." (SETTINGS-JOB-01), a computer that runs low (RECOVERY-ROOM-01), and a task that stopped by itself, whose name is the title over "The task stopped by itself." and whose click opens the page Timetable at it (SCHEDULE-TASK-01).
- **States:** in M1 none of its own. From M4 an alert: shown / clicked / closed / taken back. The notice inside: shown / gone by itself / opened / closed. The number: none / 1 to 9 / "9+".
- **Data:** the event and its id, `attention` `{id, kind}`, and what waits, `pending` (WIRE-FEED-03), with the rule for which events notify (PRIN-ATTENTION-01); the settings `notifications` and `notificationSound` (`src/trebell-state.mjs:43-44`); the bridge's `notify({title, body, silent})`, which the new UI also passes the event's id to (`desktop/preload.cjs:27`); the main process shows a notification only while the window is not both visible and focused, and a click brings the window back (`desktop/main.mjs:970-984`); the classic's texts (`desktopNotify`, `ui/src/App.jsx:1860`, its calls at `:3232`, `:3238`, `:3251`, `:3432`, `:3678`), most of which name no thread: only a finished turn of the thread the window shows names it (`:3432`), as does, on Codex, an auto review's denial (`:3531`). The new UI's own: `ui-next/src/shell/attention.ts:1-66`, whose window title counts the threads that wait.

  S4-5. For a window with `threadFacts` the record's `attention` has two fields more, `what`, one of the table or `finished` or `failed`, and `facts`, what its words name: `{"id":"th-41:tu-9:failed","kind":"failed","what":"limit","facts":{"limit":"five_hour","untilMs":1766571600000,"goesOn":true},"atMs":1766553600000}`. The bridge:

  ```
  trebellDesktop.notify({"id":"th-41:tu-9:approval:1","threadId":"th-41","title":"Approval needed","body":"…","silent":true,"stay":true})
  trebellDesktop.alerts.done({"threadId":"th-41"})     or {"id":"…"}: takes back what it showed of it, also from the system's list
  trebellDesktop.alerts.onOpen(handler)                ← {"threadId":"th-41","id":"th-41:tu-9:approval:1"}
  trebellDesktop.alerts.number({"count":3,"waits":1})
  ```

  The desktop shows an id once, whichever window asks for it. "Stays" is the system's own (`timeoutType` `never`) on Windows and Linux; on macOS the person picks it in the system's settings. The number is a small picture on the taskbar's button on Windows, the Dock's number on macOS, the launcher's where a Linux desktop has one.

  In a browser tab: the browser's own notifications (`Notification`), which a press asks for, `trebell-next:alerts` `{"on":true}` in that browser, and `desktop` in `/api/bootstrap`, `true` while the desktop app runs this server.
- **Rules:**
  - The title says what the event is and the body names the thread by its title (WIRE-FEED-03); a thread with no title is "Untitled thread".
  - `silent` is the opposite of `notificationSound`, and from M3 always true; with `notifications` off, nothing is sent (PRIN-ATTENTION-01).
  - With "Also when a turn finishes well" off, a turn that finished well asks for none (M3).
  - The main process shows what the window asks for, unchanged in M1.
  - From M4, where an event is told: no window of Trebell Code is in front, then as an alert; the window in front shows its thread, then nowhere, as its card or its end is there to see; that window shows something else, then as the notice inside. Never twice.
  - "Tell me inside the window too", "An alert stays until I have seen it" and "Count on the taskbar icon" are settings of Notifications (`alerts.inside`, `alerts.stay`, `alerts.badge`). With "Alerts" off neither an alert nor a notice inside comes, and the number stays as its own switch says.
  - The notice of a turn that finished well goes after 10 seconds, but not while the pointer or the keyboard is on it. Any other stays until it is opened or closed, or its thread was seen. When a third comes, the older of the two that finished well goes, else the oldest; the list of threads has its mark all the same.
  - **At the window's foot** everything has its place, from below: the Undo toast (SIDEBAR-UNDO-01); one line of the window's own that goes by itself (why a key did nothing, the size of the zoom, that the window or the server was started again); lines that stay until they were read or pressed (an entry of the palette that failed, threads that were cut off), the newest lowest, two at most and "2 more" over them; then the notices of other threads. Nothing there covers Send, and what goes moves the others down and never up under the pointer.
  - Other chapters use the same place for what happened out of sight: a thread that could not be moved (PROJECT-MOVE-01), an action that failed as a thread was put away (PROJECT-ACTIONS-01), a set-up that failed (WORKTREE-SETUP-01), a send in the background (AGENTS-SEND-01). They count towards the two.
  - A row of turns that follow each other by themselves calls once, at the last of them, and a comparison once for all of its threads (AGENTS-BEGAN-01, AGENTS-MODELS-01). A run with nothing to report calls nobody. A turn that only took note of progress calls nobody, and the one that reports its end does (LEDGER-DESK-1).
  - A goal the person paused calls nobody; one that is met, or paused by a budget, a limit or its harness, does (LEDGER-DESK-2).
  - A snoozed, settled or archived thread calls nobody; a snoozed one that asks or fails has woken and calls (SIDEBAR-SNOOZE-01). A private thread is in no alert, no notice and no number while "Cover private details" is on (SIDEBAR-PRIVATE-01), and in the texts of the others the covered pieces are five blocks (SETTINGS-PRIVATE-01).
  - A helper that begins, a warning of Codex's own review and a further look it asks for call nobody, unlike in the classic, since nothing of them waits for the person: they stand in Work and in the turn (AGENTS-LIST-01, CONV-NOTICE-01).
  - A terminal calls nobody, and its bell neither (TERMINAL-SCREEN-01).
  - After a drop the window compares the list it reads again with what it knew: an event newer than the last one it had heard of is told now, by the rules above. Of more than three at once one alert says "4 threads have news.", and a click opens the first that waits.
  - The number goes down as threads are seen. It is asked of nobody: the window that has the feed counts, the main window's, and the main process keeps the last number while that window is loaded again. On Windows a window that is hidden has no button on the taskbar; the small icon's dot and tooltip say it then (DESKTOP-KEEP-01).
  - Quitting takes all alerts back. One that a crash left behind starts Trebell Code when it is clicked, and no more.
  - **In a browser tab** Settings has Notifications from M4 on while the server is not the desktop app's, with one more row on top: "Alerts from this tab", with "Allow", for which the browser asks. The alert and its click are as above, for the tab that runs; of several tabs one shows it. A tab beside a running desktop app has none, as that app tells the person: "The desktop app of this computer alerts you." A browser that refuses is named with where to change it: "Your browser does not allow alerts from this page. Its page settings change that."
  - A screen reader hears a notice inside the window once, politely; F6 reaches it, Enter opens it, Delete closes it. At 480 px it is as wide as the window.
- **Checks:**
  - a. Given the bridge stub and a Native thread "Fix the parser's offsets" asking for an approval while the window is hidden, then `notify` is called once with the title "Approval needed", the body "Fix the parser's offsets is waiting for your approval.", `silent` true, and the event's id.
  - b. Given `notificationSound` on and a turn that fails, then `notify` is called with "Turn failed" and `silent` true, and the first of the two sounds plays once (until M3 `silent` false, and no sound of the window's).
  - c. (M4) Given that alert clicked, then the window shows the thread with its card in view, and `alerts.done` names the thread; given the thread opened from the list instead, then the alert is gone from the screen and from the system's list.
  - d. (M4) Given the window in front on thread A, when B asks a question, then a notice inside names B, no alert is asked for, and Open shows B's card; given A itself asks, then neither comes.
  - e. (M4) Given `alerts.inside` off, then nothing shows inside; given `alerts.stay` off, then `stay` is false and the alert goes by the system's own time.
  - f. (M4) Given B finished and C failing while A shows, then two notices stand there, B's goes after 10 s and C's stays; given D and E waiting too, then the two newest stand there, and the list has the marks of all.
  - g. (M4) Given two threads that wait and one that finished unseen, then the number is 3; given the finished one opened, then 2; given ten, then "9+".
  - h. (M4) Given the socket down while a thread asks and another finishes, when it is back, then both are told once; given four, then one alert says "4 threads have news."
  - i. (M4) Given a goal of six turns in a hidden window, then one alert comes, "Goal met"; given it paused by the person, then none. Given Claude Code hearing from a log it listens to, then no alert comes until the listening is over.
  - j. (M4) Given a turn that a limit ended with a pick to go on, then the alert reads "Fix the parser stopped. The 5-hour limit of Claude Code is used up until 17:20. It goes on by itself then."
  - k. (M4) Given `npm run gui` and a tab that was allowed to alert, when the tab is behind and a thread asks, then the browser shows one alert, and its click brings the tab with the thread; given the desktop app running that server, then the row says so and nothing is asked for.
  - l. (M4) Given a thread in a window of its own and its alert clicked, then that window comes to the front and the main one does not.
  - m. (M4) Given an Undo toast, a key that says why it is off, a palette entry that failed and two threads that wait, then five things stand over each other in that order, Send is free, and once the first two are gone by their own time the failure and the notices are still there.
- **Test hooks:** the e2e bridge stub records each `notify` call with its payload (PRIN-ATTENTION-01), and from M4 `alerts.done` and `alerts.number`; `data-tb="toast.thread"` with `data-tb-thread-id`, `data-tb-what`, `data-tb-state="shown|leaving"`; `data-tb="toast.threadOpen"`, `data-tb="toast.threadClose"`; `settings.row` with `data-tb-setting="alerts.inside|alerts.stay|alerts.badge|alerts.tab"`; `data-tb="alerts.allow"` with `data-tb-state="ask|on|refused|desktop"`; schema `threadAttention`.
- **Sources:** `desktop/main.mjs:970-984`, as of `e903109f` `:1008-1024`; `desktop/preload.cjs:27`; `ui/src/App.jsx:1860`; `ui-next/src/shell/attention.ts:1-66`; `src/agent-relay.mjs:2394-2395`; PRIN-ATTENTION-01; SETTINGS-ALERTS-01; WW-REQ-2, WW-REQ-4, WW-REQ-9; LEDGER-DESK-1, LEDGER-DESK-2, LEDGER-DESK-9.

## Updates

### DESKTOP-UPDATE-01 New versions, and getting them in

- **Milestone:** M4 (the row Updates and its notice are SETTINGS-ABOUT-01's, M3).
- **What the person sees:** Updates in About goes on saying where things stand, with these states more:

  | State | The row says | What it offers |
  |---|---|---|
  | Stands still | Nothing has come for a minute, so the loading was ended. Or the same of the look for a new version | Download again; Check now |
  | Waits for another connection | Version 2.2.0 is out. This connection is paid for by volume, so it is not loaded by itself. | Download |
  | Ready, loaded by itself | Version 2.2.0 is ready. It goes in when you quit Trebell Code. | Restart to update |
  | Did not go in | Version 2.2.0 did not go in. You still have 2.1.6. | Try again, Open the newest version, Open the log |

  Two settings stand under it, in More: **Load new versions by themselves**, off as it comes, and **Versions you get**, Finished ones or Early ones too.

  **Restart to update** asks as before, and lists what would end with it, kind by kind, as the question before quitting does (DESKTOP-START-01): "2 threads are at work and would be cut off: Fix the parser, Write the docs.", then programs that run in the background and in terminals, slow actions, pages with words that are not sent. With nothing of these it asks nothing and restarts.

  **After an update that did not take,** the next start says so once in the notices lane: "Version 2.2.0 did not go in. You still have 2.1.6.", with "What happened", which opens the row, and Dismiss.

  **Early versions.** With "Early ones too" the row says which one is an early one: "Version 2.3.0-beta.2 is out, an early one." Back on "Finished ones" nothing changes at once. The row says "You have an early version. The next finished one takes its place.", and where an earlier finished one can read the threads as they are now, it offers "Go back to 2.2.0".
- **States:** SETTINGS-ABOUT-01's, with the four above.
- **Data:** the desktop's updater asks once, 4 s after the start, and loads and installs on a press alone (`desktop/updater-controller.mjs:28-73`; `configureUpdater`, `desktop/main.mjs:73-92`, `:1086-1087`). A loading that stands still never ends. Download takes the version found at the start, days old by then (`:47-51`). An installer that does not open leaves the app as it was and says so (`recoverLaunchFailure`, `:53-56`; `recoverAfterFailedUpdateInstall`, `desktop/main.mjs:846-854`). Of an update only the parts that changed are loaded, since each release is published with the list of its parts (`scripts/make-windows-release.ps1:373-405`). Both stay as they are.

  S4-136. The state the bridge gives gains `by`, `person` or `itself`; `code`, why a step ended: `stalled`, `metered`, `offline`, `no-space`, `no-write`, `not-ours` or null; `early`; `back`, the finished version that can be gone back to, or null; and `lastTry` `{"version":"2.2.0","atMs":…,"took":false}`. The desktop's file holds `updates` `{"loadByItself":false,"channel":"finished"}` and, from the press on Restart on, `updating` `{"from":"2.1.6","to":"2.2.0","atMs":…}`, which the next start holds against its own version and takes away.

  ```
  trebellDesktop.updates.configure({"loadByItself":true,"channel":"early"})  → {"loadByItself":true,"channel":"early"}
  trebellDesktop.updates.get()  → {"status":"downloaded","currentVersion":"2.1.6","availableVersion":"2.2.0","by":"itself","code":null,"early":false,"back":null,"percent":100,"checkedAtMs":…,"lastTry":null}
  trebellDesktop.updates.goBack()                                             loads and installs `back`, asking as Restart to update does
  ```

  Whether a connection is paid for by volume is asked of Windows as a version is about to be loaded by itself (the connection's cost, `NetworkCostType` `Fixed` or `Variable`). macOS and Linux do not say; there it counts as not.
- **Rules:**
  - **The newest one, always.** Download looks for the newest version first when the last look is over ten minutes old, and loads that. A version that comes out while another waits ready takes its place only when it is loaded whole.
  - **It lets go.** A look or a loading from which nothing came for 60 seconds ends with `stalled`. What was loaded is kept and the next try goes on from it. One that loads by itself tries again with the next look (SETTINGS-ABOUT-01's pace), at most three times for a version, and says nothing outside its row.
  - Loaded by itself, a version goes in as Trebell Code is quit, without a window of the installer and without starting it again. It never goes in as the computer shuts down or the person signs out, where Windows would end it half way. "Restart to update" puts it in now and opens Trebell Code after it.
  - Without room on the disk for the version, twice its size, it is not loaded, and the row says what is missing (`no-space`).
  - What Restart to update asks about comes from `GET /api/closing` and the pages, by DESKTOP-START-01's rules for what is a reason to ask, but whatever "Quitting while agents work" says. Cancel, which has the keyboard, leaves the version ready.
  - What the person was doing is there afterwards: the windows (DESKTOP-WINDOW-01), the drafts, and the threads that were cut off, as RECOVERY-RESTART-01 has it.
  - A window left open over an update says so and loads anew on a press (`notice.server.newer`, LAYOUT-NOTICES-01), and before a version changes the threads' database it keeps a copy (RECOVERY-START-01).
  - **Going back** is offered only while the database says that the older version may open it (`needs`, RECOVERY-START-01). Else the row says "2.2.0 cannot read what this version has written. The next finished version takes its place." No thread is lost by a switch in either direction.
  - **The installer** (Windows; `nsis` in `package.json:176-187`, which gains a script of its own, `build/installer.nsh`):
    - before it changes anything it ends every program that runs from the folder Trebell Code is installed in, found by its path, also a single one that was left behind, and waits up to 10 seconds for them to be gone; one that stays is named with its number, with Try again and Cancel;
    - it unpacks the new version beside the old one, and only when that is whole puts it in the old one's place. Broken off at any point, by itself, by the person or by a power cut, it leaves one version that starts;
    - it runs under Windows' stricter protection of memory (`ForceRelocateImages`, on for every program), as companies set it.
  - **For whoever makes a release** (P-730): the trial run of a release starts it once more on what an older one left behind: a home of the last finished version and one of the version before, made by those versions with settings, projects, 200 threads of three harnesses and a picture each, and kept with the tests. The release stops when a thread does not open, a setting changed, the log has an error, or no copy of the database was made.
  - **Installed with Windows' own package manager** (`winget install Trebell.TrebellCode`, P-729): the release puts its entry there as it is published. The app then updates itself as always, and the manager sees the version that is there. It needs a signed installer, so it comes with the next item.
  - **An installer Windows does not warn about** (P-738) waits for the owner: a signing service in the maker's name. With it the installer and the app are signed as they are built, and the app checks that an update bears the same name before it goes in (`not-ours`). Nothing else here depends on it.
  - **macOS and Linux** (P-739) wait for the owner: both packages are set up and were never tried on a real computer. On Linux the package's files then belong to the system alone, and what Trebell Code starts (agents, editors, browsers, terminals) gets the variables the person's own programs have, without those the package adds for itself: every part of `LD_LIBRARY_PATH`, `PATH`, `XDG_DATA_DIRS` and `GSETTINGS_SCHEMA_DIR` that lies in the package's folder is taken out (`src/runtime-environment.mjs:133-134`) (P-731).
- **Checks:**
  - a. Given a scripted loading that stops at 42%, then after 60 s the row says that nothing came, Download again goes on from 42%, and nothing had to be restarted (P-365).
  - b. Given 2.2.0 found on Monday and 2.2.1 out since, when Download is pressed on Thursday, then 2.2.1 is loaded.
  - c. Given "Load new versions by themselves" on, then 2.2.0 is loaded with no press, the row reads that it goes in with the next quit, and quitting installs it without a window; given a connection Windows calls `Variable`, then nothing is loaded by itself, and Download loads it.
  - d. Given two threads at work, then the question names both; given none and a long build in a terminal, or a page with a half-filled form, then it names that; given nothing that would be lost, then no question comes.
  - e. Given an installer that ends without changing anything, then the next start's notice says that 2.2.0 did not go in, and the row offers Try again; after the next that works, neither shows.
  - f. Given an `esbuild.exe` left running from the installed folder, then the installer ends it and goes on; given the installer ended by force while it unpacks, then the old version starts; given `ForceRelocateImages` on, then it installs.
  - g. Given "Early ones too" and 2.3.0-beta.2 installed, whose database 2.2.0 may open, when "Go back to 2.2.0" is pressed, then 2.2.0 starts with every thread, those of the early version among them; given one it may not, then the button is not there and the sentence is.
  - h. Given a computer that shuts down with a version ready, then nothing is installed, and it is ready at the next start.
  - i. Given a release whose trial on the older home loses a setting, then the release script stops and names it.
  - j. Given an installer that does not open, then the app is back as it was and the row says so, as today (P-857).
- **Test hooks:** `data-tb="about.update"` with `data-tb-state` as in SETTINGS-ABOUT-01, `stalled`, `metered` and `not-taken`, and `data-tb-by`; `data-tb="about.goBack"`; `settings.row` with `data-tb-setting="about.loadUpdates|about.channel"`; `data-tb="notice"` with `data-tb-kind="update-failed"`; `data-tb="dialog.update"` with `data-tb-count`; the updater's tests script the release server (`tests/updater.test.mjs`); the release script's own trial.
- **Sources:** `desktop/updater-controller.mjs:1-75`; `desktop/main.mjs:73-92`, `:846-854`, `:1086-1087`; `package.json:142-187`; `scripts/make-windows-release.ps1:241-371`, `:373-424`; `src/runtime-environment.mjs:133-134`; SETTINGS-ABOUT-01; LAYOUT-NOTICES-01; RECOVERY-START-01; RECOVERY-RESTART-01.

## Pictures, links and files

### DESKTOP-PICTURES-01 Pictures of windows and of the screen in a message

- **Milestone:** M4 (the desktop app on Windows; its key and settings are SETTINGS-DESKTOP-01's, M3).
- **What the person sees:** a picture of what stands on the screen goes into the message in one press, in one of three ways:

  | Way | What it takes |
  |---|---|
  | the key of window pictures, in any program (`desktop.pictures`) | the window in front. Trebell Code comes up with the picture in its message box |
  | "A picture of a window" in the menu at + (COMPOSER-PARTS-01) | a list of the open windows with a small picture and the name of each; Enter or a press takes that one |
  | "A picture of the screen" in the same menu | the whole screen; with several, a list of them first. Trebell Code steps aside for that moment |

  The picture is a chip, "Notepad, notes.txt", or "Screen, 2560 × 1440", which opens the viewer (CONV-VIEWER-01). With "Also take the window's text" on, what the window says goes with it as a second file, and the chip says "With its text".
- **States:** no picture / the list being read / picking / being taken / on its way into the draft / there / could not be taken, with why.
- **Data:** the key takes the window in front (`captureActiveSnapshot`, `desktop/main.mjs:673-698`), found again by its name among the windows that can be captured (`snapshotSourceScore`, `:613-622`), so of two windows with one name it can take the wrong one, and of a terminal whose name keeps changing none. Its files wait in the app's folder, the newest 20 (`pendingSnapshots`, `:145-152`), until a window has put them into a draft (`attachSnapshot`, `ui/src/turn-support.js:652-673`). The classic's camera button takes the main screen (`captureDesktop`, `ui/src/App.jsx:4890-4897`; `desktopScreenshot`, `desktop/main.mjs:526-543`).

  S4-137 takes the window by what Windows calls it: the number of the window in front (`GetForegroundWindow`, which today's reading has as `handle`) is the middle part of a source's id, `window:133420:0`. The bridge gains:

  ```
  trebellDesktop.pictures.windows()   → {"windows":[{"id":"window:133420:0","title":"notes.txt","program":"Notepad","small":"data:image/png;base64,…"}]}
  trebellDesktop.pictures.screens()   → {"screens":[{"id":"screen:0:0","name":"Screen 1","width":2560,"height":1440,"main":true,"small":"…"}]}
  trebellDesktop.pictures.take({"id":"window:133420:0","text":false})  → {"picture":{"id":"snapshot-1766550000000-a1b2c3","title":"notes.txt","program":"Notepad","width":1280,"height":900,"hasText":false,"atMs":1766550000000}}
  ```

  What it took is read, put into the draft and let go as the key's pictures are (`snapshots.read(id)`, `ack(id)`). The chip is of the kind `window`, its `from` `{"title","program","atMs"}` (COMPOSER-CHIP-01); the text is a second file marked `{"with":true}`.
- **Rules:**
  - The window taken is always the one in front as the key was pressed, also with two of one name and with a name that changes meanwhile. Where Windows gives no picture of it by itself, its place is cut out of the screen's picture.
  - A window whose program allows no picture comes out black: the chip is not made, and the note line says "Notepad allows no picture of its window."
  - A picture goes into the message box of the thread or draft shown last, in the window used last. A page, Settings or Usage in front gives way to it. A draft that is being sent keeps what it had, and the picture is for the next message.
  - Pictures that waited while no window could take them go into the draft that shows first, in the order they were taken. One whose files are gone is passed over with "The picture is no longer on this computer."
  - A picture is let go only once the draft holds it, so that a window that breaks between loses none (LEDGER-PERF-31).
  - One at a time: a key held or pressed twice, and a second press in the menu, take one (LEDGER-DESK-5).
  - "A picture of the screen" hides Trebell Code's windows for it when they lie on that screen, and shows them again as they were, also when it fails.
  - The list of windows leaves out Trebell Code's own, those without a name, and minimized ones.
  - A harness that takes no pictures says so at the chip, as at any picture (COMPOSER-ATTACH-01).
  - In a browser tab and on macOS and Linux both entries are off, "This works in the desktop app on Windows.", on the last two until P-739 is decided.
  - The list of windows is one of pictures with their names under them: the arrow keys go from one to the next, Escape closes it, and at 480 px two stand side by side. A screen reader hears "Picture of Notepad added to the message".
- **Checks:**
  - a. Given two Notepad windows named "notes.txt" and the second in front, when the key is pressed, then the picture is the second's; given a terminal whose name changes each 200 ms, then it is taken (P-698).
  - b. Given a thread shown and the key pressed in another program, then Trebell Code is in front, one chip "Notepad, notes.txt" is in the message box with the keyboard behind it, and the picture's files are gone from the app's folder.
  - c. Given "Also take the window's text", then two files go with the message and one chip shows.
  - d. Given "A picture of the screen" with two screens, then a list of two comes first; given one, then the picture has no Trebell Code window in it (LEDGER-COMP-175).
  - e. Given three pictures taken while the window was loading, then all three chips are in the draft that shows first, in their order; given the classic UI, then it takes them as today.
  - f. Given the key held for two seconds, then one picture is taken.
  - g. Given Settings open and the key pressed, then Settings closes and the picture is in the message box behind it.
- **Test hooks:** `data-tb="composer.addMenuItem"` with `data-tb-action="window|screen"`; `data-tb="pictures.list"` with `data-tb-kind="window|screen"` and `data-tb-state="reading|shown|failed"`; `data-tb="pictures.source"` with `data-tb-id`; `data-tb="composer.chip"` with `data-tb-kind="window"`; the desktop tests stand in for Windows' list; the e2e bridge stub records `pictures.take` and `snapshots.ack`.
- **Sources:** `desktop/main.mjs:145-162`, `:526-543`, `:556-698`; `desktop/snapshot-config.mjs:1-24`; `ui/src/App.jsx:1241`, `:2124-2138`, `:4890-4897`; `ui/src/turn-support.js:652-673`; SETTINGS-DESKTOP-01; COMPOSER-CHIP-01; COMPOSER-PARTS-01; LEDGER-COMP-175, LEDGER-DESK-5.

### DESKTOP-LINKS-01 Links that open Trebell Code

- **Milestone:** M4 (the desktop app).
- **What the person sees:** a link that begins with `trebell://` opens Trebell Code from any program on this computer, and starts it where it does not run:

  | Link | Opens |
  |---|---|
  | `trebell://thread/<thread id>` | that thread, in the window that has it (SIDEBAR-MENU-01's Link copies it) |
  | `trebell://new?text=…` | a new draft with these words, and what else the link names |

  A link to a draft can also name the project by its name (`project`) or by the address of its repository (`repo`), the harness (`harness`), the model (`model`) and Thinking (`thinking`). The draft stands ready in the message box with a line over it: "This came with a link. Read it before you send it." Nothing is ever sent by itself.

  When the link holds signs that do not show, they are taken out, and the line says so and stays: "This came with a link. 12 signs that do not show were taken out of it. Read it before you send it."

  `/link` in the message box makes such a link from the draft and copies it: "The link is copied. It holds your words, the project, the harness, the model and Thinking."
- **States:** a link: opened / its thread is not here / its project is not here / its harness or model cannot be had here / not a link of ours. `/link`: copied / too long / nothing typed / the clipboard refused.
- **Data:** no link opens the app today: a second start's arguments are looked at for `--classic-ui` alone (`desktop/main.mjs:974-983`). S4-138 makes `trebell` a scheme of the app (`app.setAsDefaultProtocolClient`, and `protocols` in `package.json`'s `build`, so that the installer makes and removes it), and hands over what comes by a second start's arguments, the first start's own, or macOS' `open-url`:

  ```
  trebell://new?text=Look%20at%20the%20failing%20check&repo=github.com/acme/parser&harness=codex&model=gpt-5.6&thinking=high
  trebellDesktop.links.onOpen(handler)  ← {"kind":"new","text":"Look at the failing check","repo":"github.com/acme/parser","project":null,"harness":"codex","model":"gpt-5.6","thinking":"high","taken":0}
  trebellDesktop.links.onOpen(handler)  ← {"kind":"thread","threadId":"th-41"}
  ```

  `taken` is how many signs were taken out. Which project `repo` is, the server knows by the remotes of each (GIT-HOST-01).
- **Rules:**
  - **A link writes a draft or shows a thread, and nothing else.** It never sends, runs, adds a project, changes a setting or answers a card. It cannot name an access level or a file: a link that does is opened without them, and the line says "The link asked for Full access. That is for you to pick."
  - It never touches a draft that is there: it opens one of its own, which stands under Not sent like any other when it is left (COMPOSER-DRAFT-01). The line over it belongs to the draft: it is there after a reload too, and goes when the message is sent, the box is emptied, or its cross is pressed.
  - Taken out are signs that show nothing or turn the order of what is read: characters of no width, those that change the direction of writing, tags, and control characters but for the line's end. Of more than three empty lines after each other two stay.
  - The words can hold 8,000 characters. A longer link is cut there, and the line says "The link was longer than 8,000 characters and was cut."
  - A thread that is not here: "The thread of this link is not on this computer." in the small notice's place. An archived one opens as it is, a private one gives way as in the list (SIDEBAR-PRIVATE-01).
  - A repository that is no project here: the draft is a General chat's, and the line has "This link is for github.com/acme/parser, which is no project here.", with "Clone it" (PROJECT-CLONE-01). Several that fit: the one used last. A harness or a model that cannot be had is left at the person's own, and the line names it.
  - A link pressed inside Trebell Code goes the same way, without leaving the window (CONV-LINKS-01). One in a page of Trebell's browser opens nothing (BROWSER-TAB-01).
  - `/link` puts in the words, the repository's address or else the project's name, the harness, the model and Thinking. Files, chips and keys are left out, and what it says names them: "2 files did not fit into a link." It takes 4,000 characters of words: "This is too long for a link. A link holds 4,000 characters."
  - **From a web page:** a comment on GitHub shows links of `http` and `https` alone. `https://trebell.dev/open#new?…` carries the same words behind the `#`, which a browser keeps to itself, and that page hands them on to `trebell://`. It waits for the owner, who puts the page online; until then `/link` makes the first form alone.
  - While the classic UI is loaded a link brings its window to the front and opens nothing.
  - What is written into the log of a link is its kind alone.
- **Checks:**
  - a. Given Trebell Code not running and `trebell://thread/th-41` opened, then it starts and shows that thread; given it running with that thread in a window of its own, then that window comes to the front.
  - b. Given the link of the example, then a new draft of parser holds the words with Codex, GPT-5.6 and High picked, the line stands over it, and no request to a model left.
  - c. Given a link with 12 characters of no width in its words, then none is in the draft and the line counts 12.
  - d. Given a link with `access=full` and `file=C:/secret.txt`, then neither counts, and the line says so for the access level.
  - e. Given a draft "Fix" in the message box and a link opened, then the new draft shows and "Fix" stands under Not sent.
  - f. Given a repository nobody has here, then the sentence and "Clone it" stand there.
  - g. Given `/link` with 5,000 characters typed, then nothing is copied and the note line says why; given 100 and one file, then the copied link opens the same words, and the sentence names the file.
- **Test hooks:** `data-tb="composer.fromLink"` with `data-tb-taken`, `data-tb-why="ok|cut|no-project|no-harness|no-model|asked-access"`; `data-tb="composer.fromLinkClone"`, `data-tb="composer.fromLinkClose"`; `data-tb="composer.note"` with `data-tb-kind="link"`; the desktop tests start the app with a link as its argument; the e2e bridge stub sends `links.onOpen`.
- **Sources:** `desktop/main.mjs:962-983`; `desktop/navigation-policy.mjs:1-18`; COMPOSER-SLASH-01; COMPOSER-DRAFT-01; SIDEBAR-MENU-01; CONV-LINKS-01; GIT-HOST-01; PROJECT-CLONE-01.

### DESKTOP-FILES-01 Files opened with it, and files dragged out of it

- **Milestone:** M4 (the desktop app).
- **What the person sees:** a folder or a file opened with Trebell Code, from the file manager's "Open with", dropped on its icon, or given to the `trebell` command:

  | What | Opens |
  |---|---|
  | a folder that is a project, or lies in one | the start screen for that project |
  | any other folder | the start screen with that folder picked: it becomes a project, as with "Open a folder" (PROJECT-ADD-01) |
  | a file inside a project | a new draft of that project with the file as a chip, and the file shown in Files |
  | any other file | a new draft of a General chat with the file attached |

  **Out of it,** a file's name and a picture can be dragged into a folder, a mail or any other program, where they arrive as a real file: from a reply, a step, the message's chips, the tree, the changed files, the viewer, and the list of pictures and recordings of pages.
- **States:** a file dragged out: being made ready / on its way / dropped / cannot be dragged, with why.
- **Data:** nothing of this exists (`desktop/preload.cjs`; `desktop/main.mjs:912`). S4-138:

  ```
  trebellDesktop.links.onOpen(handler)     ← {"kind":"paths","paths":["H:/work/parser"]}
  trebellDesktop.files.place(file)         → "H:\\work\\parser\\notes.md"     where a dropped, pasted or picked file lies, or null for one that lies nowhere
  trebellDesktop.files.ready({"address"})  → {"path":"…/drags/chart.png"}     a picture that is no file yet, written as one
  trebellDesktop.files.drag(["H:/work/parser/notes.md"])   from the `dragstart` of what is pulled
  trebellDesktop.pickDirectory({"several":true})           → ["H:/work/a","H:/work/b"], [] when it is cancelled; without an argument as today
  ```

  `place` comes with S4-121 (COMPOSER-PATH-01) and serves PROJECT-ADD-01 and TERMINAL-PUT-01 too; `files.copy`, `files.save`, `files.cancel` and `files.picture` are FILES-MENU-01's and FILES-KINDS-01's (S4-17).
- **Rules:**
  - What is opened so writes nothing into the folder and sends nothing. Several files at once go into one draft; of several folders each becomes a project and the first one opens.
  - A path that is not there says so in the small notice's place: "There is no notes.md in H:/work."
  - On Windows the installer puts Trebell Code among the programs of "Open with" for folders and files, never as the usual one for a kind of file. On macOS a file dropped on the Dock's icon goes the same way (`open-file`).
  - Dragged out is the file itself, never its address. A picture an agent made, or a page's, that is no file yet is written into a folder of its own as the pointer comes to it, so that it is there when the pull begins; that folder is emptied as Trebell Code starts.
  - Only a file of this computer can be dragged, and only one that shows in the window: the main process takes a path that is a file and gives nothing else away. One in a WSL system or on a linked computer says "This works for folders on this computer.", and "Save a copy" stands in its menu.
  - Pulled within Trebell Code a file goes where it is dropped: into the message box as a chip, into a terminal as its path (TERMINAL-PUT-01).
  - The keyboard has "The file" under Copy in the file's menu, and "Save a copy" (FILES-MENU-01).
  - What an agent changes in the file while it is pulled arrives as it was when it was dropped.
- **Checks:**
  - a. Given `src/parser.js` named in a reply, when it is dragged into a folder of the file manager, then the file is there with the same bytes, and the project's is unchanged.
  - b. Given a chart an agent made that was never saved, when it is dragged into a mail, then the mail has `chart.png`.
  - c. Given a folder nobody added and "Open with Trebell Code", then the start screen has it picked as a project with the message box ready, and nothing in the folder changed; given one below a project's, then that project opens and none is added.
  - d. Given `notes.md` of a project, then a draft of that project has its chip and Files shows it; given one outside, then a General chat's draft has it attached.
  - e. Given a file of a linked computer, then the pull does nothing and the reason shows at the pointer.
  - f. Given the window asked for a path that is a folder, or that is not there, then nothing is pulled.
- **Test hooks:** `data-tb-drag="file"` on what can be pulled; `data-tb="drag.why"`; the desktop tests start the app with paths; the e2e bridge stub records `files.ready` and `files.drag`.
- **Sources:** `desktop/preload.cjs:26-31`; `desktop/main.mjs:219-235`, `:912`, `:974-983`; PROJECT-ADD-01; COMPOSER-ATTACH-01; FILES-MENU-01; TERMINAL-PUT-01.

## From a terminal, and from other programs

### DESKTOP-COMMAND-01 The trebell command

- **Milestone:** M4.
- **What the person sees:** `trebell` in any terminal opens Trebell Code and works with its threads. "The trebell command in every terminal" in Desktop (`desktop.command`) puts it there and takes it away again. The row says where it stands: "Terminals that are open now know it once they are opened again.", or, when another program of that name comes first, "Terminals find another trebell first, in C:/tools."

  | Typed | Does |
  |---|---|
  | `trebell` or `trebell gui` | opens Trebell Code, or brings it to the front |
  | `trebell .`, `trebell <folder or file>` | opens that there (DESKTOP-FILES-01) |
  | `trebell new "words"` | starts a thread in the folder the terminal is in, and says its ID |
  | `trebell write <thread> "words"` | sends a message to a thread, after a turn that runs; with `--now` into it |
  | `trebell wait <thread>` | waits until its turn is done and prints the reply |
  | `trebell read <thread>` | prints the last reply; with `--all` the conversation |
  | `trebell threads` | lists the threads, the newest first |
  | `trebell stop <thread>` | stops its turn |
  | `trebell limits`, `trebell costs` | what is left of every plan; what the last 7 days came to (USAGE-LEFT-01, USAGE-USED-01) |
  | `trebell add [folder]` | makes the folder a project (PROJECT-ADD-01) |
  | `trebell doctor` | looks whether everything is there, also when Trebell Code does not start (RECOVERY-LOG-01) |
  | `trebell run …`, `trebell models` | as today: Codex with the words given to it, and the models of a provider |
  | `trebell help`, `trebell --version` | |

  `new` takes `--in <folder>`, `--worktree`, `--harness`, `--model`, `--thinking`, `--access`, `--name`, `--file <path>` (more than once), `--wait` and `--shape <file>`; `threads` takes `--in` and `--state works|waits|failed|idle`; `wait` takes `--for <seconds>`. With `--json` every command prints plain data, one object, and nothing else.

  A script goes by the number a command ends with:

  | Ends with | Means |
  |---|---|
  | 0 | done |
  | 1 | the turn failed or was stopped, or the command could not do it |
  | 2 | the thread waits for the person, for an approval, an answer or a form |
  | 3 | the time of `--for` is over and the turn still runs |
  | 4 | the answer does not have the shape that was asked for |
  | 5 | Trebell Code is not running |
  | 64 | the command was not typed right; what is wrong and what to type stands there |
- **States:** the setting: off / being put there / there / there, but another one comes first / could not, with why. A command: done / waiting / as the table's numbers.
- **Data:** the command of today is in the source copy alone (`bin/trebell.mjs`; `package.json:26-29`, not in the packed files, `:126-136`). It starts Codex, lists models and checks three things; `gui`, which its help promises, is handed to Codex as a message, as is every word it does not know (`src/trebell.mjs:12-36`, `:75-96`, `:98-141`).

  S4-139. The installed app has the command in it. The switch writes a small starter, `trebell.cmd` on Windows and `trebell` elsewhere, into `bin` in Trebell Code's folder and puts that folder on the person's own `PATH` (Windows), or a link to it into `/usr/local/bin`, else `~/.local/bin`. The starter runs the app's own program as Node with `bin/trebell.mjs`. The desktop's bridge has it: `trebellDesktop.command.get()` → `{"on":true,"path":"C:/Users/ada/.trebell-code/bin","first":null,"why":null}`, `set(true)`.

  As it starts, the server writes `server.json` into its home, for the person alone (mode 0600): `{"url":"http://127.0.0.1:3210","pid":4102,"version":"2.2.0","key":"…"}`, and takes it away as it ends. The command asks there, with the key as `Authorization: Bearer …`:

  ```
  → POST /api/command {"do":"new","words":"Add a test for tabs","folder":"H:/work/parser","worktree":false,"harness":"codex","model":null,"thinking":null,"access":null,"name":null,"files":[],"shape":null,"clientId":"cm-6f0a"}
  ← {"thread":{"id":"th-90","title":"Add a test for tabs","harness":"codex","folder":"H:/work/parser"},"turnId":"tu-1"}
  → POST /api/command {"do":"wait","thread":"th-90","seconds":50}
  ← {"thread":"th-90","state":"waits","waitsFor":{"kind":"approval","words":"Run npm test"},"reply":null}
  ← {"thread":"th-90","state":"done","waitsFor":null,"reply":"Added two tests.","files":3,"tookMs":94000,"value":null}
  → POST /api/command {"do":"threads","folder":null,"state":"works"}
  ← {"threads":[{"id":"th-41","title":"Fix the parser","project":"parser","harness":"codex","state":"works","atMs":1766550000000}]}
  ← 409 {"error":"There is no thread th-9.","code":"no-thread"}
  ```

  `state` is `works`, `waits`, `done`, `failed`, `stopped` or `idle`. `do` is also `write` (`thread`, `words`, `now`, `files`, `clientId`), `read` (`thread`, `all`), `stop` (`thread`), `add` (`folder`), `open` (`path`, or null for the window alone), and `limits` and `costs`, which answer what `GET /api/usage/limits` and `GET /api/usage/summary?time=7d` do (S3-70, S3-74); the command puts it into words. Without the key the route answers 401. A thread may be named by the end of its ID, as long as it is the only one.
- **Rules:**
  - A thread the command starts is one like any other: it stands in the list, asks its approvals in Trebell Code and goes by the project's settings for new threads (PROVIDER-START-01), but for what the command names. Its message says where it came from, "From a terminal", by `{"kind":"command"}` (CONV-MSG-01).
  - Nothing is started twice: the command gives each send an id of its own and asks again under it when nothing answered (WIRE-SUBMIT-05).
  - `new` in a folder that is no project makes none: the thread works in that folder, as one of a General chat does in its own (PROJECT-NEW-01). `trebell add` makes the project.
  - It opens no window and takes none to the front, but for the first two rows of the table. What needs Trebell Code and does not find it says "Trebell Code is not running. Start it with: trebell", and ends with 5.
  - **An answer in a fixed form** (`--shape`): the file is a JSON Schema. Codex and Claude Code are given it in their own way (`outputSchema` of `turn/start`; the SDK's `outputFormat`), every other harness in the message's words. The reply is read as JSON and held against it with `zod`, which is there. One that does not fit is told to the agent once, in a turn of its own, with what is wrong; the second that does not fit ends the command with 4 and prints what is wrong and the answer. `--wait` is understood. With `--json` the value stands in `value`.
  - A word that is no command is no longer given to Codex: "There is no command “fix”. To start a thread: trebell new \"fix the parser\"". `trebell run` goes on doing that.
  - An agent that runs the command is an agent. A step with `trebell` in it is never a routine one (REQUEST-LEVEL-02) and counts among what goes outside the project (`src/policy-engine.mjs:76-80`), so it asks wherever such a step does (REQUEST-LEVEL-01), and its card is the only one.
  - Which thread it runs in the server knows by `TREBELL_THREAD_TOKEN`, a ticket like that of AGENTS-TOOLS-01 which every program of a harness is started with and the command hands on; what the person types in a terminal has none. For such a thread the level it names is held to the thread's own, a private thread is neither listed, read nor written to (SIDEBAR-PRIVATE-01), and a message it writes is one that thread's agent wrote (`by` `thread`, CONV-MSG-01). The name ends in a word that keeps its value out of every output (`isSecretEnvironmentName`, `src/secret-redactor.mjs`).
  - Keys never go through it: nothing of it prints or takes one. What it prints of a reply has its secrets out (`redactSecretText`).
  - The switch asks nothing of an administrator. Taken off, the starter and the entry on the `PATH` go, and what stood on it before stays as it was. An update keeps it. When the entry cannot be written the row says why.
  - The command knows the running server alone: with `TREBELL_HOME` set it asks the one of that home.
  - Plain words come in the terminal's width, without colours where `NO_COLOR` is set or the output goes into a file.
- **Checks:**
  - a. Given the installed app and the switch turned on, when a new terminal is opened and `trebell .` typed in `H:/work/parser`, then Trebell Code is in front with parser picked; turned off, then a new terminal knows no `trebell`, and `PATH` is byte for byte as before (P-697).
  - b. Given `trebell gui`, then the app opens and no Codex starts (P-515).
  - c. Given `trebell new "Add a test" --harness codex --wait --json`, then one thread is made, the printed object has its reply, and the command ends with 0; given a turn that asks for an approval, then it ends with 2 and names what is asked; given a failed one, 1 (P-509).
  - d. Given a schema with `count` as a number and an agent that first answers "three" and then `{"count":3}`, then two turns ran and the printed value is that object; given two wrong answers, then it ends with 4 (P-722).
  - e. Given Trebell Code closed, then `trebell threads` ends with 5 and says what to type.
  - f. Given the server cut off right after it took a `new`, then the command asks again with its id, and one thread is there.
  - g. Given a Supervised thread whose agent runs `trebell new "x" --access full`, then its card shows the command, and the new thread, once allowed, is Supervised; given one at Full access that runs `trebell threads` and `trebell read` of a private thread, then the first has it not and the second says that there is no such thread, while both work in the person's own terminal; given `env` run by an agent, then the step shows no ticket.
  - h. Given `trebell fix the parser`, then nothing starts and the words to type stand there with 64.
  - i. Given another `trebell` earlier on the `PATH`, then the row names its folder.
- **Test hooks:** `settings.row` with `data-tb-setting="desktop.command"`; `data-tb="command.where"` with `data-tb-state="off|doing|on|other|failed"`; schemas `commandParams`, `commandResult`; the command's tests run `bin/trebell.mjs` against a scripted server and read what it prints and ends with.
- **Sources:** `bin/trebell.mjs:1-7`; `src/trebell.mjs:1-141`; `src/paths.mjs:8-10`; `src/local-request-guard.mjs:62-107`; `package.json:26-29`, `:126-141`; WIRE-SUBMIT-01; WIRE-SUBMIT-05; AGENTS-TOOLS-01; USAGE-LEFT-01; USAGE-USED-01.

### DESKTOP-OUTSIDE-01 Programs that may use Trebell Code

- **Milestone:** M4 (programs on this computer alone).
- **What the person sees:** an agent that runs in a terminal of its own, outside Trebell Code, can be given a way in: to see projects and threads, start one, write to it and wait for the answer. "Programs that may use Trebell Code" in Connections (`connections.outside`) lists them; none is there as it comes. "Add a program" opens a form:

  | Field | Takes | As it comes |
  |---|---|---|
  | Name | what it is called here | none |
  | It may work in | all projects, or the ones picked | the ones picked, none yet |
  | Threads it starts are at most | Read only, Supervised, Auto-accept edits, Auto | Supervised |
  | It may read | the threads it started; all threads of those projects | the threads it started |
  | It may write to | the threads it started; all threads it may read | the threads it started |
  | At work at once | how many threads, 1 to 10 | 2 |

  Saved, its row shows what to give that program, one line to copy: `claude mcp add trebell -- trebell connect op-3`, and for any other program the command alone, `trebell connect op-3`. The row says when it was used last and what it has at work now: "Used at 14:02, 1 thread at work". Opened, it lists the threads it started. "Take back" ends its way in at once.

  What such a program did is said where it did it: "From nightly, a program outside" at a message it wrote, and in the thread's tooltip in the list.
- **States:** per program: never used / used / at work, with how many / taken back. A call: runs / waits for the person / refused, with why.
- **Data:** nothing lets another program in today but the server's own routes, which answer any program of this computer (`src/local-request-guard.mjs:90-101`). S4-140: `POST /api/outside` `{"do":"add"|"set"|"remove",…}`, whose answer is the list as it then is, for a new one with its `command`, the line to copy, and for each what it has `atWork` and the `threads` it started; and the setting `outsidePrograms`, a list of `{"id":"op-3","name":"nightly","projects":["pr-3"],"access":"supervised","reads":"own","writes":"own","atOnce":2,"madeAtMs":…,"usedAtMs":…}`; its key is a file of its own in Trebell Code's folder, `outside/op-3.key`, for the person alone, and never in the settings, an answer or a log.

  `trebell connect op-3` is an MCP server on its own input and output. It reads that key, speaks with the running server at `/mcp/outside` and offers these, described in one sentence each:

  | Tool | Takes | Answers |
  |---|---|---|
  | `projects` | nothing | each project it may work in: name, folder, how many threads |
  | `find_threads`, `read_thread` | as in AGENTS-TOOLS-01 | the same, of what it may read |
  | `start_thread` | `task`, `project`; `harness`, `model`, `thinking`, `access`, `worktree` | the thread's ID, its folder and branch |
  | `write_to_thread` | `thread`, `text`; `when` | sent, queued or in the running turn |
  | `wait_for_thread` | `thread`; `seconds`, 240 as it comes | the reply, or that it still works, or what it waits for |
  | `stop_thread` | `thread` | whether a turn ran there |
- **Rules:**
  - It gets no more than its row says, held on the server for each call. A higher level than its own is refused with the level it may have. What it starts asks its approvals in Trebell Code, of the person: the tool then answers "It waits for the person in Trebell Code", and the program can neither answer nor see more of the card than that.
  - Full access is not among the levels: a program outside that works without any question can be started with a harness of its own.
  - It sees no settings, keys, other programs, tasks or private threads (SIDEBAR-PRIVATE-01), and changes no project.
  - What it reads of threads is marked as information, not as instructions, and secrets are out of it. What it writes says so in the thread and to the agent there: "This message is from nightly, a program outside Trebell Code."
  - More threads at once than its number: "2 of its threads are at work already."
  - Take back holds from that moment: a call under way ends with "This program may no longer use Trebell Code.", and what it started works on. It can be undone for 5 seconds, after which the key is deleted.
  - With Trebell Code closed the program gets "Trebell Code is not running."
  - The row says what this is and is not: "It keeps a program to what you give it here. A program that runs under your name on this computer can read your files all the same."
  - Programs on other computers and on the web are not let in.
- **Checks:**
  - a. Given "nightly" with the project parser, Supervised and 2, then a scripted MCP client over `trebell connect op-3` lists parser alone, starts a thread there and waits for its reply, and the list has it with "From nightly".
  - b. Given `access` `auto` asked for, or a project it was not given, or a third thread at once, then each is refused with its reason and nothing starts.
  - c. Given its thread asking for an approval, then the card stands in Trebell Code, the tool says that it waits, and after Allow the next wait brings the reply.
  - d. Given "Take back" while it waits, then the call ends with the sentence, its next one is refused, `op-3.key` is gone six seconds later, and the thread goes on; given Undo within the five, then its next call works.
  - e. Given a thread of the person's own and "the threads it started", then it is neither found nor read.
  - f. Given the settings, every answer and the log after a and d, then none holds the key.
- **Test hooks:** `settings.list` and `settings.entry` with `data-tb-setting="connections.outside"` and `data-tb-entry`; `data-tb="outside.command"`; `data-tb="outside.takeBack"`; `data-tb="outside.thread"` with `data-tb-thread-id`; schemas `outsideProgram`, `outsideParams`.
- **Sources:** `src/local-request-guard.mjs:62-107`; `src/repository-mcp-stdio.mjs`; `src/shared-tool-catalog.mjs:37-117`; SETTINGS-LIST-01; AGENTS-TOOLS-01; CONV-MSG-01; REQUEST-LEVEL-01.

## The agent's calls of the app's tools

### DESKTOP-TOOLS-01 The browser and computer tools, answered by the window

- **Milestone:** M1 (answered by the new UI in the desktop app), M4 (answered by the desktop app's main process, with the window hidden, S4-1).
- **What is sent, and when:** Trebell Native's calls of the app's browser and computer tools come to the window that sent the turn as `item/tool/call` (WIRE-REQUEST-01), and the new UI answers them as the classic window does, with the same content, so the model reads the same answers:
  - the browser tools (`trebell_browser`: open, back, forward, reload, snapshot, runtime, click, type, set_viewport, screenshot) drive the desktop's Agent Browser window through the bridge, and a screenshot answers the picture with its address, title and size;
  - the computer tools (`trebell_computer`) on Windows: a screenshot in any access level, answered with the picture and the display's position and scale; moving the mouse, clicking, scrolling, typing and pressing keys only when the calling thread's own access level is Full access, which the call carries (`trebellAccess`, S1-13), never the composer's;
  - a refusal for each tool the window cannot run: the browser tools outside the desktop app ("Agent browser is only available in the desktop app."), the computer tools outside the Windows desktop app ("Computer use is only available in the Windows desktop app."), mouse and keyboard control below Full access ("Desktop mouse and keyboard control requires Full access mode."), and an unknown tool by its name.

  The submit's `desktopTools` says what this window can answer, so a new thread is given only the tool groups the window can answer (WW-NEW-2). From M3 the server also leaves out a group the person switched off, for this computer or for the project, and answers a call of it itself with the refusal of a window without the desktop app (S3-13, SETTINGS-ACCESS-01).

  **From M4 the main process answers** both groups for every turn a window of the new UI sent: the browser's tools on the pages of Browser (BROWSER-TOOLS-01), the computer's as it does today. So an agent goes on with them while the window is hidden, closed to the small icon, loading again, or shows another thread (BROWSER-TAB-01, DESKTOP-KEEP-01).
- **States:** asked / answered / refused.
- **Data:** the call, `{threadId, turnId, callId, namespace, tool, arguments, trebellAccess}` (`src/agent-relay.mjs:1541`; WIRE-REQUEST-01; S1-13); the classic's answers and refusals (`answerToolCall`, `ui/src/turn-support.js:42-83`), the answer `{contentItems, success}`, a failure's text as a failure (`:43-47`); the content shaped by the shared tool catalog (`sharedToolResponseContent`, `src/shared-tool-catalog.mjs:113`); the bridge's `browser.*` and `computer.*` (`desktop/preload.cjs:30-36`, `:72-95`); where computer control is offered (`desktopBridgeToolAvailability`, `ui/src/desktop-tool-availability.js:1-6`); a browser receipt recorded as evidence by the server from the answer (WW-TOOL-6).

  S4-1, the road between the server and the main process. The server's process (PERF-P12) and the main process speak over the channel the system gives them, in plain messages. Each side numbers its own; an `answer` bears the number it answers:

  ```
  server → {"n":41,"do":"tool","call":{"threadId":"th-41","turnId":"tu-9","callId":"call_c2","namespace":"trebell_browser","tool":"click","arguments":{"ref":"e7"},"trebellAccess":{"permissionMode":"auto"}},"helperOf":null,"environmentId":null}
  main   → {"answer":41,"result":{"success":true,"contentItems":[{"type":"inputText","text":"{\"ok\":true,\"url\":\"http://localhost:5173/\"}"}]}}
  server → {"n":42,"do":"cancel","call":41}
  server → {"n":43,"do":"name","threadId":"th-41","ref":"e7"}
  main   → {"answer":43,"result":{"role":"button","name":"Save","title":"Orders","site":"http://localhost:5173"}}
  main   → {"n":7,"do":"power","facts":{"battery":true,"locked":false,"woke":false}}
  ```

  | `do` | From | For |
  |---|---|---|
  | `tool`, `cancel`, `name` | the server | an agent's call, its end before the answer, and what a name in a page stands for, asked before an approval |
  | `starting`, `ready`, `work`, `pace` | the server | DESKTOP-START-01; what works and what waits, DESKTOP-KEEP-01; how often new versions are looked for (S3-19) |
  | `power`, `network`, `closing` | the main process | S3-19; RECOVERY-NETWORK-01; that it is to end, RECOVERY-END-01 |
- **Rules:**
  - The answers' words and content are the classic's, so the model reads the same: the refusals above are sent as they are and are not strings of the UI.
  - The access level is the calling thread's, from the call itself (PRIN-THIN-01).
  - Each call is answered once, on the socket it came on; a call the window cannot run is refused at once, never left waiting.
  - A call that comes before the tools' code has loaded waits for it, and calls keep their order. When that code cannot load, the call runs nothing and is refused in the classic's words: "Part of Trebell could not load. Reload Trebell to get it back." (LEDGER-PERF-10)
  - The pull request link and delegation calls never reach a window: the server answers them for the calling thread (S1-13).
  - From M4 the main process answers the browser's tools on the pages of BROWSER-TAB-01, by BROWSER-TOOLS-01's rules, for every turn that a window of the new UI sent. A turn a classic window sent stays that window's. The road carries three things beside the call: the thread and, for a helper, the thread that started it; the folder's environment; and a question before the approval, what a name such as `e7` stands for in the page the thread has in hand, answered with its role, its name, the page's title and its site.
  - From M4 the window no longer stands between: a call over the road never comes to it as `item/tool/call`, and closing or loading it ends none. The submit's `desktopTools` still says what may be offered, so a thread sent from a browser tab has neither group (BROWSER-PLAIN-01).
  - From M4 a call ends with its turn: Stop, a turn that ends and a thread that is put away send `cancel`, after which nothing more of it happens, and its answer is dropped. A main process that does not answer within the tool's own time (BROWSER-TOOLS-01; 30 s for the computer's) is refused with "The desktop app did not answer."
  - From M4 the computer's tools act on the main screen as today, on Windows alone. While the screen is locked they are refused: "The screen is locked, so nothing can be seen or pressed." Moving, clicking and typing go one after the other, whichever threads ask.
  - From M4 what an agent of a harness other than Trebell Native asks of the browser takes the same road (AGENTS-TOOLS-01). The computer's tools stay with the threads that are offered them today.
- **Example:** WIRE-REQUEST-01's, a click from a Supervised thread refused.
- **Checks:**
  - a. Given a Supervised thread running in the background while the composer shows Full access for another thread, when its agent calls the computer tool to click, then the new UI answers `success:false` with the Full access reason, and the bridge stub records no click (PRIN-THIN-01 check a).
  - b. Given a Full access thread on Windows, when its agent clicks, then the bridge stub records the click and the answer is `success:true`.
  - c. Given a browser tab, when a browser tool is called, then the answer is `success:false` with "Agent browser is only available in the desktop app."
  - d. Given a browser tab, then the submit's `desktopTools` is `{browser:false, computer:false}`; given the desktop app on Windows, `{browser:true, computer:true}`.
  - e. Given two browser calls before the tools' code has loaded, when it loads, then both run in their order and are answered; when it cannot load, then both are refused with those words, neither runs, and the window goes on.
  - f. Given `agentBrowser` false and a Codex thread started before that, when its agent calls `trebell_browser`, then no window gets the call and the answer is `success:false` with "Agent browser is only available in the desktop app."
  - g. (M4) Given a turn of Trebell Native with the window closed to the small icon, when its agent opens a page, takes its picture and clicks, then all three are answered, the page stands in the thread's Browser once the window is back, and no `item/tool/call` went to a window.
  - h. (M4) Given a thread at Auto and a click on `e7`, then the card reads "Press “Save”" with the page's title and site, since `name` was asked first.
  - i. (M4) Given Stop while a page loads for a call, then `cancel` goes and the late answer changes nothing.
  - j. (M4) Given a classic window that sent the turn, then its calls go to that window as today, and the goldens hold.
- **Test hooks:** schemas `toolCallParams`, `toolCallResult`, from M4 `roadMessage`; the e2e bridge stub records each browser and computer call and its answer; from M4 the desktop tests read the road with a scripted other side.
- **Sources:** `ui/src/turn-support.js:42-83`; `src/shared-tool-catalog.mjs:113`; `desktop/preload.cjs:30-36`, `:72-95`; `ui/src/desktop-tool-availability.js:1-6`; BROWSER-TOOLS-01; PERF-P12; WW-TOOL-1 to WW-TOOL-11, WW-NEW-2; LEDGER-DESK-8, LEDGER-DESK-11, LEDGER-DESK-12, LEDGER-DESK-13.

## The settings of M4 in this chapter

They stand in the sections 09-settings names, in the columns of SETTINGS-ROW-01. A setting of the desktop's own file shows in the desktop app alone.

| Setting | Name | Control | As it comes | Kept in | Place | Found by | Item |
|---|---|---|---|---|---|---|---|
| `desktop.awake` | Keep this computer awake while agents work | switch | On | `keepAwake` | Desktop, First | sleep, awake, standby, power, laptop, lid | DESKTOP-KEEP-01 |
| `desktop.command` | The trebell command in every terminal | switch, with where it stands | Off | the person's `PATH`; the bridge's `command.get()` | Desktop, More | command line, terminal, path, cli, script, trebell | DESKTOP-COMMAND-01 |
| `alerts.inside` | Tell me inside the window too | switch | On | `nextUi.alertInside` | Notifications, First | notice, banner, another thread, pop up | DESKTOP-NOTIFY-01 |
| `alerts.stay` | An alert stays until I have seen it | switch | On | `nextUi.alertStays` | Notifications, First | stay, timeout, disappear, close | DESKTOP-NOTIFY-01 |
| `alerts.badge` | Count on the taskbar icon | switch | On | `nextUi.alertBadge` | Notifications, First | number, count, taskbar, Dock, icon | DESKTOP-NOTIFY-01 |
| `alerts.tab` | Alerts from this tab | action: Allow | not asked | `trebell-next:alerts` of that browser | Notifications, First, in a browser tab alone | browser, permission, allow, tab | DESKTOP-NOTIFY-01 |
| `alerts.room` | Say when this computer runs low | switch | On | `lowRoom` | Notifications, First | memory, disk, space, processor, slow, full | RECOVERY-ROOM-01 |
| `about.loadUpdates` | Load new versions by themselves | switch | Off | `updates.loadByItself` of the desktop's file | About, More | automatic, download, update, background | DESKTOP-UPDATE-01 |
| `about.channel` | Versions you get | choice: Finished ones, Early ones too | Finished ones | `updates.channel` of the desktop's file, `finished` or `early` | About, More | beta, preview, early, stable, channel | DESKTOP-UPDATE-01 |
| `about.log` | Log files | action: Open the folder; Gather a report; Let an agent look for the fault | | none | About, More | log, logs, folder, support, debug, crash | RECOVERY-LOG-01 |
| `connections.outside` | Programs that may use Trebell Code | list | none | `outsidePrograms` | Connections, More | outside, external, agent, access, script, MCP | DESKTOP-OUTSIDE-01 |

- The sentence of `desktop.awake`: "The screen still goes dark, and closing the lid still sends a laptop to sleep. On battery Windows may let it sleep all the same."
- `keepAwake` and `lowRoom` are new keys of the settings' top level, `true` unless set, each with its check in `updateSettings` (SETTINGS-SAVE-01). `outsidePrograms` is the server's alone, on a route of its own (`POST /api/outside`).
- "Alerts" off puts `alerts.inside` and `alerts.stay` off with "Switch on Alerts first."

## What loads when, and what is measured

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| The start page | before the server, from a file of the desktop app | 6 KB as a file, in no bundle | its first frame within 500 ms of the start | DESKTOP-START-01 |
| The notice inside the window, and the number | with the shell, in the first load | 1 KB | nothing is drawn while nothing happened | DESKTOP-NOTIFY-01 |
| The window of one thread: its header | the first such window | 2 KB | the conversation drawn within 800 ms of the press | DESKTOP-WINDOWS-01 |
| The menu of the right mouse button | the first press of it | 3 KB | the menu within 100 ms | DESKTOP-MENU-01 |
| The question before quitting, the line over a draft of a link, the list of windows for a picture | the first use of each | 5 KB together | the question within 300 ms of the press on Close | DESKTOP-START-01, DESKTOP-LINKS-01, DESKTOP-PICTURES-01 |
| Programs from outside, in Settings | the first opening of the list | 3 KB | as any section | DESKTOP-OUTSIDE-01 |

At idle nothing of this asks for anything (PERF-P6): the number, the small icon and the hold on the computer change with what the server tells.

## The server and desktop work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-1 | The road between the server and the main process; the agent's calls of the app's browser and computer tools answered by the main process, with the window hidden | DESKTOP-TOOLS-01 |
| S4-5 | Alerts by their event: what called and its facts in the thread's record, each id shown once, kept until seen, taken back, opening the thread; the number on the icon; an alert from a browser tab | DESKTOP-NOTIFY-01 |
| S4-130 | The window's place, size, screen and least size, the whole screen, the zoom in the main process, what Trebell Code's own page may use | DESKTOP-WINDOW-01, DESKTOP-ZOOM-01 |
| S4-131 | Windows of single threads: a list of windows, a bridge that answers the one that asked, their places | DESKTOP-WINDOWS-01 |
| S4-132 | What lies under the right mouse button, words for a wrong one, the languages and the dictionary; the menu bar of macOS from the commands | DESKTOP-MENU-01 |
| S4-133 | The start page, a start while the last one closes, `GET /api/closing` and the question before quitting, Cmd+Q held | DESKTOP-START-01 |
| S4-135 | What works and what waits, for the small icon; `keepAwake` and the hold on the computer | DESKTOP-KEEP-01 |
| S4-136 | Updates that let go, load by themselves and go in with the quit, one that did not take, early versions and the way back, the installer's own steps, the trial of a release on older data | DESKTOP-UPDATE-01 |
| S4-137 | A window by its number, lists of windows and screens, Trebell Code out of the way | DESKTOP-PICTURES-01 |
| S4-138 | The scheme `trebell`, files and folders opened with the app, several folders picked at once, files made ready and dragged out | DESKTOP-LINKS-01, DESKTOP-FILES-01 |
| S4-139 | The command in the installed app, `server.json`, `POST /api/command`, answers in a fixed form | DESKTOP-COMMAND-01 |
| S4-140 | `outsidePrograms`, `POST /api/outside`, `trebell connect` and `/mcp/outside` | DESKTOP-OUTSIDE-01 |

S4-134 is PERF-P12's, S4-141 to S4-148 are 23-recovery's, S4-149 is PERF-REST-01's and S4-4 PERF-P8's. No new package comes with this chapter.

## Later

- **Waits for the owner:** an installer that is signed, and with it the entry in Windows' package manager (P-738, P-729); Trebell Code for macOS and Linux (P-739, P-731); the page on trebell.dev that hands a web link on (DESKTOP-LINKS-01).
- **M2:** the Labs switch in the classic UI's Settings and "Back to classic" through it (the main process's choice).
- **M3:** 09-settings: running on with the window closed and starting at sign-in, window pictures and their key (SETTINGS-DESKTOP-01), the system's region and whether it is on battery or locked (S3-19), updates and their notice (SETTINGS-ABOUT-01).
- **M5:** the new UI as the desktop app's default (S5-1). The classic UI's own bridge, its agent browser window and its captures go with the classic.

## Carried

Rows of the desktop area with milestone M1 there are none; these are its rows and features of M4. Rows of performance and recovery stand in 16-performance and 23-recovery.

| Row or feature | Carried by |
|---|---|
| LEDGER-COMP-175 | DESKTOP-PICTURES-01 |
| LEDGER-DESK-1 | DESKTOP-NOTIFY-01, with AGENTS-BEGAN-01 |
| LEDGER-DESK-2 | DESKTOP-NOTIFY-01, with GOAL-RUN-01; the alert names the thread, whose goal's line stands there |
| LEDGER-DESK-3 | LAYOUT-HEADER-01 (M1); the whole screen's control is DESKTOP-WINDOW-01's |
| LEDGER-DESK-4 | DESKTOP-ZOOM-01 |
| LEDGER-DESK-5 | SETTINGS-DESKTOP-01 (M3), with DESKTOP-PICTURES-01 |
| LEDGER-DESK-7 | SETTINGS-DESKTOP-01 (M3), with DESKTOP-KEEP-01 |
| LEDGER-DESK-8 | DESKTOP-TOOLS-01 |
| LEDGER-DESK-9 | DESKTOP-NOTIFY-01, with SETTINGS-JOB-01 for the Windows sandbox's set-up; that a delegated task begins, a further look and a warning of Codex's own review are left out as alerts: nothing in them waits for the person, and they stand in Work and in the turn |
| LEDGER-DESK-10 | LAYOUT-HEADER-01 (M1) |
| LEDGER-DESK-11 | DESKTOP-TOOLS-01 |
| LEDGER-DESK-12 | SETTINGS-ACCESS-01 (M3) with the goldens; DESKTOP-TOOLS-01 leaves them as they are |
| LEDGER-DESK-13 | SETTINGS-ACCESS-01 (M3) with the goldens; DESKTOP-TOOLS-01 leaves them as they are |
| P-340 | DESKTOP-UPDATE-01 (S4-136) |
| P-364 | DESKTOP-KEEP-01 (S4-135) |
| P-365 | DESKTOP-UPDATE-01 (S4-136) |
| P-383 | DESKTOP-START-01 (S4-133) |
| P-385 | DESKTOP-NOTIFY-01 (S4-5) |
| P-386 | DESKTOP-NOTIFY-01 |
| P-500 | DESKTOP-WINDOW-01 (S4-130) |
| P-501 | DESKTOP-WINDOW-01 (S4-130), with LAYOUT-NARROW-01 |
| P-502 | DESKTOP-MENU-01 (S4-132) |
| P-503 | DESKTOP-UPDATE-01 (S4-136) |
| P-507 | DESKTOP-NOTIFY-01 (S4-5) |
| P-508 | DESKTOP-NOTIFY-01 (S4-5) |
| P-509 | DESKTOP-COMMAND-01 (S4-139) |
| P-515 | DESKTOP-COMMAND-01 (S4-139) |
| P-570 | DESKTOP-START-01 (S4-133) |
| P-690 | DESKTOP-OUTSIDE-01 (S4-140) |
| P-693 | DESKTOP-LINKS-01 (S4-138); the page on trebell.dev waits for the owner |
| P-694 | DESKTOP-WINDOWS-01 (S4-131) |
| P-695 | DESKTOP-START-01 (S4-133), with PERF-P12 |
| P-696 | DESKTOP-WINDOW-01 (S4-130) |
| P-697 | DESKTOP-COMMAND-01 (S4-139) |
| P-698 | DESKTOP-PICTURES-01 (S4-137) |
| P-700 | DESKTOP-UPDATE-01 (S4-136), with RECOVERY-START-01 |
| P-722 | DESKTOP-COMMAND-01 (S4-139) |
| P-727 | DESKTOP-FILES-01 (S4-138) |
| P-729 | DESKTOP-UPDATE-01; it waits for the owner with P-738 |
| P-730 | DESKTOP-UPDATE-01 (S4-136) |
| P-731 | DESKTOP-UPDATE-01; it waits for the owner with P-739 |
| P-734 | DESKTOP-NOTIFY-01 (S4-5) |
| P-738 | DESKTOP-UPDATE-01, waits for the owner |
| P-739 | DESKTOP-UPDATE-01, waits for the owner |
| P-743 | DESKTOP-NOTIFY-01, with AGENTS-BEGAN-01 |
| P-763 | DESKTOP-PICTURES-01, with SETTINGS-DESKTOP-01 |
| P-854 | DESKTOP-START-01 |
| P-855 | DESKTOP-ZOOM-01 |
| P-856 | DESKTOP-UPDATE-01, as it is |
| P-857 | DESKTOP-UPDATE-01, as it is |
| P-861 | DESKTOP-NOTIFY-01 (M1) |
| P-862 | DESKTOP-NOTIFY-01, PRIN-ATTENTION-01 (M1) |
| P-863 | PRIN-ATTENTION-01 (M1), with DESKTOP-NOTIFY-01 |
| P-867 | LAYOUT-NOTICES-01 (M1), with DESKTOP-UPDATE-01 |
