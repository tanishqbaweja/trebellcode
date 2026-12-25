# 23 Recovery

What happens when something breaks, and what stands afterwards: a start that fails, a file with the threads that is damaged or newer than the app, a window that dies, what goes on after a restart and what does not, a harness that died, hangs or refuses, a change of network, a computer that runs out of room, the log, files that are linked or cut off by a power cut, programs that must not stay behind, and an error that has to be read.

It uses these parts as they are, by their ids: the error screen, the startup failure and a part that cannot load (LAYOUT-ERROR-01 to LAYOUT-ERROR-03), the notices lane (LAYOUT-NOTICES-01), the small notice at the window's foot (DESKTOP-NOTIFY-01), reading and failing (SETTINGS-ERROR-01, PANEL-FAIL-01), a question (COMPONENT-DIALOG-01), a slow action (SETTINGS-JOB-01), carrying a turn on (COMPOSER-CONTINUE-01, WIRE-CONTINUE-01), what a fresh session is handed (AGENTS-HAND-01). What a terminal keeps is TERMINAL-KEEP-01's, what a page keeps BROWSER-TAB-01's. Its words are in `strings.md` under `recovery.*`.

What holds for every item here:

- **Nothing that was said is lost.** Threads, messages and answers are written as they come, drafts are in the browser's storage. What can be lost is named: the last seconds of an output, a step that was cut off.
- **Trebell Code mends what it can by itself, once or a few times, and then says so and stops.** Nothing is tried without end, and nothing that costs money is tried behind the person's back but by a setting they turned on.
- **What may have acted is never done again by itself.** A command whose end is not known is left to the person.
- **Every failure says what happened, what is still there, and what to press.** The program's own words stand under it, with keys and private folders taken out (`redactSecretText` with `forPeople`).
- Trebell Native's requests stay as they are, whatever breaks around them.
- **By keyboard, read out, narrow.** Each button here is a stop where its line stands, first the one that goes on. A line is read out once as it comes, politely, but at once where it answers a press. At 480 px a line has its buttons under its words; no words and no button go away.

"The server" is Trebell Code's server, in a process of its own beside the desktop's (PERF-P12). Lines in this chapter's data and sources lines are as of `e903109f`.

**Changelog.**

- First written for `spec-M4` (M4-spec).

## The start

### RECOVERY-START-01 A start that fails, and the file with the threads

- **Milestone:** M4.
- **What the person sees:** when Trebell Code cannot start, its window says so in the place of the start page (DESKTOP-START-01): "Trebell Code could not start", one sentence with the reason and the file or the program in the way, and buttons. "Copy this" and "Open the log" are always there.

  | `code` | The sentence | The other buttons |
  |---|---|---|
  | `port` | {program} uses port 3210, which Trebell Code needs. | Try again, Use another port |
  | `port-ours` | A Trebell Code from before still runs and does not answer. | End it and start |
  | `newer` | This Trebell Code is too old for your threads. Version 2.4.0 has worked with them since. | Look for a newer version, Start with the copy of 14 Dec |
  | `damaged` | The file with your threads is damaged. | Repair it, Bring back the copy of 14 Dec, Start without threads |
  | `busy` | Another program holds the file with your threads. | Try again |
  | `no-room` | Trebell Code needs 2.4 GB on H: for a copy of your threads before it changes them. 1.1 GB are free. | Try again, Go on without a copy |
  | `no-write` | Trebell Code may not write in C:/Users/ada/.trebell-code. | Try again, Open the folder |
  | `change-failed` | Your threads could not be brought up to date. They are as they were. | Try again, Look for a newer version |
  | `server` | Trebell Code's server ended as it started. Then the line that says why | Try again |
  | `keeps-ending` | Trebell Code's server ended three times within five minutes. The same | Try again |

  **Before a new version changes the file with the threads it keeps a copy** of it and of the settings. While that takes long the start page shows how far it is, "Keeping a copy of your threads first, 18%", then "Bringing your threads up to date, 42%".

  **A Trebell Code that is too old for the file says so and changes nothing,** so the right one can be started again.

  **Repair it** reads all that can be read into a new file and says what came of it: "1,836 of 1,840 threads were brought over. 4 could not be read whole.", with their names, as far as they can be read. The damaged file stays beside it. While it works the line reads "Repairing the file with your threads, 42%", and at its end a press on "Open Trebell Code" starts. A repair that fails says why, and both files stay.

  A server that ends while Trebell Code runs is started again at once. The windows show the connection's notice meanwhile, what was at work goes by RECOVERY-RESTART-01, and the small notice says it once: "Trebell Code's server had ended and was started again.", with "What happened".
- **States:** starting / copying / bringing up to date / failed, with its code / repairing, with its share / repaired. While it runs: ended and started again.
- **Data:** three stores open one file, `trebell.sqlite`, and change its tables in place as they start, without a copy and without a number that says how they stand (`src/sqlite-agent-thread-store.mjs:53-81`, `src/sqlite-state-collections.mjs:50-97`, `src/sqlite-event-store.mjs:21-60`). An older version so opens what a newer one wrote as if it were its own. A file that is damaged, a port that is taken and any other failure end the desktop app without a word (`app.whenReady().then(…).catch`, `desktop/main.mjs:1088-1091`; `server.listen`, `src/gui-server.mjs:4433-4436`); in one case, the settings' part of the same file, the server goes on with nothing (`catch{this.collections=null}`, `src/trebell-state.mjs:197`).

  S4-141:
  - **One opening.** Before any store reads, `src/store-file.mjs` opens the file, looks at its number (`PRAGMA user_version`, 0 for all files from before) and at `needs` and `changedBy` in `agent_store_meta`, and only then hands it to the stores. `needs` is the lowest number a version must know to work with the file; `changedBy` the version that raised it. Each change of the file is an entry of one list, `{"to":3,"needs":2,"about":"…","run":…}`. A version works with a file whose `needs` it knows, also when `user_version` is higher; else it is `newer`.
  - **The copy** lies in `copies/2026-12-14-2.1.6/` in Trebell Code's folder, `trebell.sqlite` and `ui-state.json`, made with nothing open and what waited written in (`wal_checkpoint(TRUNCATE)`), by the file system's quick way where it has one, with the rights of the files it was made from. It is opened once and its threads counted before the change begins. The newest three are kept.
  - The main process gets `{"failed":{"code":"newer","facts":{"changedBy":"2.4.0","copy":{"id":"2026-12-14-2.1.6","atMs":…,"later":12}},"said":"…","lines":["…"]}}` over the road, or the end of the server's process with its last 40 lines. `facts` holds what the sentence and the buttons name: `port`, `program` and `pid` for the two of the port; `changedBy` for `newer`; `copy`, the newest one, with how many threads were used after it (`later`, null where the file cannot be counted), or null, for `newer` and `damaged`; `disk`, `needs` and `free` for `no-room`; `folder` for `no-write`; nothing for the others. A button that needs what is null is not there. `GET /api/health` says whose server answers there, `{"ok":true,"trebell":{"version":"2.1.6","pid":4102,"closing":false}}`, so that a port of ours is told from another's; the program that holds a port is found as BROWSER-SERVERS-01 finds it.
- **Rules:**
  - Nothing is changed, repaired, brought back or left out without a press, but for the change a new version makes after its copy. Each of these buttons says first what it means: "Start with the copy of 14 Dec?", "What came after it is not in it: 12 threads. The file as it is now is kept beside it."
  - A change that rewrites what is there is made in one piece: cut off by a crash or a power cut, the file is as before, and the next start begins again. One that only adds is made while Trebell Code runs, a part at a time (PERF-P8's), and raises `user_version` alone, never `needs`.
  - So most versions can be gone back from without losing a thread, and DESKTOP-UPDATE-01 offers that only then.
  - "Go on without a copy" is there for `no-room` alone. "Use another port" takes the next free one and keeps it (`port` in `desktop-prefs.json`). It says that drafts and the arrangement of windows stay with the old one, since a browser's storage goes by the address.
  - "End it and start" ends a process that answers as Trebell Code of the same home, or whose program is this app's own, and no other.
  - "Start without threads" begins a new file. The damaged one is kept as `trebell-damaged-2026-12-25.sqlite`, and Storage in Settings counts it with the copies, says where they lie and deletes what is not needed any more (SETTINGS-STORAGE-01): `GET /api/storage-cleanup` has `copies` and `damaged`, each a list of `{"id","atMs","bytes","path"}`, and `POST /api/storage-cleanup {"do":"deleteCopies"}` takes all copies but the newest, `{"do":"deleteDamaged"}` the damaged files.
  - Damage that shows while Trebell Code runs, as one thread that cannot be read, is told at that thread: "This thread cannot be read. The file with your threads is damaged in places.", with "Restart and repair", which asks as quitting does (DESKTOP-START-01) and repairs before anything else starts.
  - Started again, the server is given three tries within five minutes, then `keeps-ending` stands in the window.
  - Settings that cannot be read are LAYOUT-ERROR-02's, as today: the reason and the file, Retry, and never an empty workspace.
  - In a terminal (`npm run gui`, `trebell doctor`) the same sentence is printed and the program ends with 1. A browser tab shows that the server does not answer.
  - "Copy this" copies the sentence, the code, the versions and the last lines, without names of projects and threads. The window is drawn by the start page, whose keys and reading order are plain: the keyboard is on the first button, a screen reader hears the sentence as it comes, and at 480 px the buttons stand under one another.
- **Checks:**
  - a. Given another program on port 3210, then the window names it, Try again starts once it is gone, and nothing was left without a word (P-341).
  - b. Given a file that begins with zeros for its first page, then `damaged` shows, and nothing in the file was changed; "Repair it" on one with a broken page in the middle brings over every thread but those on it and names their count.
  - c. Given a file of 2.4 GB with number 1 and a version whose list goes to 3, then a copy exists before the first change, both shares are shown, and all threads open afterwards; given the process ended at 50% of the change, then the next start begins it again and none is lost (P-334).
  - d. Given a file with `needs` 3 opened by a version that knows 2, then `newer` shows with the version, and the file is byte for byte as before; given `needs` 2 and `user_version` 3, then it opens and works.
  - e. Given 1.1 GB free, then `no-room` names both sizes, and nothing was changed.
  - f. Given the server's process ended by hand while a thread shows, then the windows are back within 3 s, the small notice says so, and the thread's turn is told of by RECOVERY-RESTART-01; ended three times, then the window says so with the last line.
  - g. Given the settings' part of the file damaged alone, then the start says `damaged` and does not go on with an empty list.
  - h. Given `ui-state.json` that is not JSON, then LAYOUT-ERROR-02 shows as before (P-860).
- **Test hooks:** `data-tb="start.page"` with `data-tb-state="failed|repairing|repaired"` and `data-tb-code="port|port-ours|newer|damaged|busy|no-room|no-write|change-failed|server|keeps-ending"`; `data-tb="start.do"` with `data-tb-action="again|port|endOurs|newer|copy|repair|empty|withoutCopy|openFolder|copyText|log|open"`; `data-tb="start.sure"`; `data-tb="toast.server"` with `data-tb="toast.what"`; `data-tb="thread.damaged"`; schema `startFailed`; the store's tests make files of each kind.
- **Sources:** `src/sqlite-agent-thread-store.mjs:50-81`; `src/sqlite-state-collections.mjs:50-97`; `src/sqlite-event-store.mjs:21-60`; `src/trebell-state.mjs:177-202`; `src/gui-server.mjs:4018`, `:4433-4436`; `desktop/main.mjs:837-843`, `:1077-1091`; DESKTOP-START-01; DESKTOP-UPDATE-01; LAYOUT-ERROR-02; PERF-P12.

## The window

### RECOVERY-WINDOW-01 A window, a part or the graphics that broke

- **Milestone:** M4 (the error screen, M1, stays as it is).
- **What the person sees:** whatever breaks in a window, the agents go on, and the window comes back to where it was:

  | What broke | What stands there | What happens |
  |---|---|---|
  | the window's page is gone | the start page: "This window stopped working and is loaded again." | it is loaded again at once |
  | the page hangs: it has not answered for 30 seconds | the same | its page is ended and loaded again |
  | the UI breaks while it draws | the error screen (LAYOUT-ERROR-01) | the person presses Reload |
  | a part whose code cannot be had | its place says so, with Reload (LAYOUT-ERROR-03) | the rest goes on |
  | a tab of the panel, a row of the conversation | its place says so, with a button to load it again (PANEL-FAIL-01, `conv.row.reload`) | the rest goes on |
  | the graphics' program | a flicker, or slower drawing | it is started again; Trebell Code never ends over it |

  **Loaded again,** the window shows the same thread at the same place, with its draft, its panel and its folds, and at its foot for ten seconds: "This window was loaded again at 14:02. Your agents went on.", with "What happened", which opens the report of LAYOUT-ERROR-01 with "Copy error".

  A window that breaks again within five minutes waits before the next try, 5 seconds, then 30, then 2 minutes, and the line counts down: "It stopped working again. The next try is in 0:28.", with "Load it now", "Load it without what was open" and "Back to classic". After the fourth it waits for a press.

  F5 (`windowReload`) loads the window again by hand, at the same place.

  **When the graphics driver keeps failing,** three times within ten minutes, a line in the notices lane says: "This computer's graphics driver keeps failing. Trebell Code is drawn without it for now, which is slower.", with "Draw without it from the next start on", and Dismiss. About then says "Drawn without the graphics card.", with "Use it again".
- **States:** working / gone / hanging / loading again / waiting for the next try / given up until a press. Graphics: with the card / without it for now / without it by choice.
- **Data:** a page that goes away after it has drawn leaves a blank window without even its close button: only its first 15 seconds are watched (`watchFirstFrame`, `desktop/ui-start.mjs:3-34`), and nothing listens for a page that hangs or for the graphics (`desktop/main.mjs:889-941`). After a few failures of the graphics Chromium ends the whole app, and the server and its agents, which run in the same process today, with it. The first start on a new engine clears what the old one left of its drawings (`clearGpuCachesOnElectronChange`, `desktop/gpu-caches.mjs:20-39`), which stays.

  S4-142: the main process listens for `render-process-gone` (with its reason: `crashed`, `oom`, `killed`, `launch-failed`), `unresponsive` and `responsive` of each window, and `child-process-gone` of the graphics; it starts Chromium with `--disable-gpu-process-crash-limit`, so that a failing driver never ends the app. A page that hangs is ended (`forcefullyCrashRenderer`) before it is loaded again. Drawing without the card is `graphics` `"off"` in `desktop-prefs.json`, read before the app is ready (`app.disableHardwareAcceleration()`). The window tells what shows, `trebellDesktop.window.shows({"route":"thread/th-41"})`, as it changes; the place, the draft and the folds are kept by the window itself (CONV-SCROLL-04, COMPOSER-DRAFT-01, PANEL-MEMORY-01).

  "Load it without what was open" opens `/next/?plain=1`: the start screen, the panel closed, nothing read of `trebell-next:panel` and `trebell-next:back`. Drafts stay.
- **Rules:**
  - The reason is said where it helps: "It ran out of memory." for `oom`. The rest is in the report and the log.
  - Of a draft at most the last second of typing is lost (COMPOSER-DRAFT-01). A message that was on its way is asked about as after any drop (WIRE-SUBMIT-05), so it goes once.
  - The clock of 30 seconds stands still while the computer sleeps, while the page's inspector is open, and while a system's dialog of Trebell Code is.
  - The start page has the window's three controls, so the window can always be moved and closed.
  - Each window has its own count; one that breaks leaves the others as they are. A page of Browser that breaks is BROWSER-FAIL-01's and never the window's.
  - An alert that came while the window was away is told once it is back (DESKTOP-NOTIFY-01).
  - The error screen that comes back within 10 seconds of its Reload has a fourth button, "Load it without what was open", since a thread that cannot be drawn would break it again and again. So has a tab of the panel that broke twice.
  - A window with the classic UI that dies is loaded again the same way, with the classic.
  - F5 does nothing while the window is loading, and in a terminal and in Browser it is theirs (KEYS-TABLE-02).
  - The code of a window that is older than its server says so and is loaded anew on a press (LAYOUT-NOTICES-01).
- **Checks:**
  - a. Given a thread read halfway with "Fix the" typed and a turn at work, when the page's process is ended by hand, then within 2 s the same row is at the lane's top, "Fix the" is in the message box, the turn's text is whole, and the line at the foot says when (P-384).
  - b. Given a page that loops without end, then after 30 s it is ended and loaded again, and a turn that ran meanwhile lost nothing.
  - c. Given a page that dies five times in a row, then the waits are 0, 5, 30 and 120 s, then it stands with its buttons; "Load it without what was open" shows the start screen.
  - d. Given the graphics' process ended by hand ten times within a minute, then the app, a Codex turn and a terminal run on, and the notice stands there (P-476).
  - e. Given "Draw without it from the next start on", then the next start has no graphics process with the card, and About offers "Use it again".
  - f. Given F5 in a thread, then the window is back at the same row; given it in a terminal, then the program there gets it.
  - g. Given a build that throws while it draws one thread, then Reload shows the error screen again with four buttons, and the fourth leads to the start screen (P-859).
  - h. Given a new engine and leftovers of the old one, then the first start clears them, as today (P-858); given a part whose code cannot be had, then its place says so and the rest works (P-790).
- **Test hooks:** `data-tb="start.page"` with `data-tb-state="reloading|waiting|stopped"` and `data-tb-tries`; `data-tb="start.do"` with `data-tb-action="now|plain|classic"`; `data-tb="toast.reloaded"` with `data-tb="toast.what"`; `data-tb="error.plain"`; `data-tb="notice"` with `data-tb-kind="graphics"`; `data-tb="about.graphics"`; the desktop tests end the page's and the graphics' processes of a hidden window.
- **Sources:** `desktop/main.mjs:856-958`; `desktop/ui-start.mjs:1-57`; `desktop/gpu-caches.mjs:1-48`; `ui-next/src/app/ErrorScreen.tsx:1-86`; `ui-next/src/app/AppErrorBoundary.tsx:1-38`; LAYOUT-ERROR-01; LAYOUT-ERROR-03; DESKTOP-WATCH-01; WIRE-RESYNC-02.

## After a restart

### RECOVERY-RESTART-01 What goes on, what ended, and what is left to the person

- **Milestone:** M4 (what the server does by itself is there since M2, WIRE-COEXIST-04).
- **What the person sees:** Trebell Code was quit, crashed, was updated, or the computer went down, and now it runs again. Every thread stands as it stood, and each says for itself what became of its work:

  | What was going on | "Continue threads after a restart" on | Off |
  |---|---|---|
  | a turn that thought or wrote | it goes on by itself: "Goes on after Trebell Code was restarted" (AGENTS-BEGAN-01) | "Trebell Code was closed while this ran.", and Continue in the message box |
  | a turn with a step whose end is not known | it is left to the person: "“npm publish” was running as Trebell Code was closed. Look what it did before you go on.", with Continue | the same |
  | a step that waited for an approval | the step did not run; the turn goes on, and asks anew | the step did not run; Continue |
  | a turn that waited for an answer | its question stands there again, and the answer carries it on (REQUEST-KEPT-01) | the same |
  | a message the agent had not taken in yet | it is sent again | Continue sends it |
  | a turn that went on by itself three times within five minutes and was cut off each time | "Trebell Code was closed 3 times within 5 minutes while this went on. It is left to you.", with Continue | |

  **What had run on after its turn** ended with Trebell Code: a web server an agent left running, a command in the background, a helper, a wake it had planned. The thread says so in one line under its last turn, "Ended with the restart: npm run dev, the helper Explore.", with "Start npm run dev again" where Trebell Code can do that. In Work these entries read "Ended with a restart" (AGENTS-BACKGROUND-01, AGENTS-LIST-01).

  **When threads were cut off and the setting is off,** the small notice says it once for all of them: "3 threads were cut off as Trebell Code was closed.", with "Go on with all", "Show them", which opens All threads narrowed to them (SIDEBAR-ALL-01, "A turn that was cut off"), and a cross that leaves them.
- **States:** per thread: goes on / waits for its turn to go on / left to the person, with why / its question waits / went on and failed, with why. The notice: shown / answered / closed.
- **Data:** as the server starts it looks through the turns that ran (`reconcileRestart`, `src/agent-thread-store.mjs:288-341`; Codex's, `staleCodexRecoveryState`, `src/codex-recovery-evidence.mjs:31-38`): with the setting on, one that has no step of unknown outcome is to go on (`interruptedTurnRecoverySafety`, `src/agent-thread-store.mjs:128-139`), and three times within five minutes ends that (`src/restart-continuation.mjs:18-26`). The words written so far, and the message its harness never took in, are kept (`keepLiveTurn`, `delivered`). The agent is told that its turn was cut and to look what its commands did (`RESTART_CONTINUATION_PROMPT`, `:6`). Those of the relay go on when a window has said hello (`recoverPending`, `src/agent-relay.mjs:2521-2549`), Codex's when one that sends to Codex has (WIRE-COEXIST-04). Nobody is told of what had outlived its turn.

  S4-143:
  - The server carries them on by itself, for every harness, without a window: up to three at a time, the thread worked in last first, the next one once one has shown a sign of work. While a classic window is open Codex's stay its own (WIRE-COEXIST-04).
  - The end of such a turn has `error.restart`, from which the window writes its words: `{"why":"off","steps":[]}`; `why` is `off`, `unknown` (with `steps`, `[{"name":"npm publish","itemId":"call_b9"}]`), `loop`, or `failed`, with `said`, when it could not go on.
  - The records of what runs on (S4-73) and of helpers (S4-66) are written as they change, so the server knows at its start what was there. The thread's read has `endedWithRestart` `{"atMs":…,"entries":[{"id":"bg-9","kind":"command","name":"npm run dev","startAgain":true}]}` until its next message.
  - `GET /api/restart` answers `{"closedAtMs":…,"how":"quit","cutOff":[{"threadId":"th-41","title":"Fix the parser","why":"off"}]}`, `how` one of `quit`, `crash`, `update`, `shutdown`; `POST /api/restart {"do":"goOn"}` carries all of `why` `off` on, in the order above, `{"do":"leave"}` takes the notice away in every window.
- **Rules:**
  - **The agent hears what ended** with the thread's next message, in words of Trebell Code's: "Trebell Code was restarted at 14:02. This ended with it and will not answer: npm run dev; the helper Explore. Start it again if you still need it." It goes along as context, not as the person's words. Trebell Native gets nothing more than today: its own list of commands tells its agent that they are gone.
  - Continue and "Go on with all" do what COMPOSER-CONTINUE-01 does, and the thread's row shows it at once.
  - A helper thread (AGENTS-GIVE-01) goes by the table like any thread, and its reply comes back to the thread that started it once it has answered. The notice counts it like a thread, "Show them" lists it, since All threads has helper threads too, and "Go on with all" takes it along. The helpers named as ended are those of a harness's own.
  - A turn is carried on once for a restart. What stops it is said in the thread with its reason, and the others go on (LEDGER-REC-11).
  - A step whose end is not known keeps its row, "Cut off", with its command, and is never run again by Trebell Code (LEDGER-REC-9, LEDGER-REC-11). What the harness knows of it when its session is back takes the place of that word.
  - "Allow session" ends with the restart, as with every end of a session.
  - The queue of a thread that goes on goes after its turn, as always. In one that was cut off and left, it waits until the thread goes on or its next message is sent, and the queue says why (COMPOSER-QUEUE-01).
  - The rest has its own rule: a goal GOAL-RUN-01, a comparison's threads each as a turn, a run of a task that was missed SCHEDULE-RUN-01, a limit's wait CONV-LIMIT-01, the set-up of a worktree, which is `cut-off` and runs again with the next message, WORKTREE-SETUP-01, a Git action, whose folder says what it left, GIT-RUN-01, a clone PROJECT-CLONE-01, a thread that waited to move PROJECT-MOVE-01, terminals TERMINAL-KEEP-01, pages BROWSER-TAB-01. A slow action that was cut off is gone, and its row says nothing of it (SETTINGS-JOB-01).
  - The setting is General's (`general.continue`), off as it comes, and kept (LEDGER-SET-49). With it off nothing goes on by itself.
  - The notice inside the window comes for a quit as for a crash, but not when nothing was at work. It is closed for good by its cross and by the first of its threads that is opened and carried on by hand; the others keep Continue.
  - Nothing goes on while the threads' file waits for a press (RECOVERY-START-01).
- **Checks:**
  - a. Given the setting on and a Claude Code turn cut off while it wrote, with no window opened, then it goes on once within five seconds of the start, its first words stay as a reply of their own, and its line says why it runs (P-744).
  - b. Given a Codex turn that ran `npm publish` as the server was ended, then it does not go on, its end names the command, and Continue starts one turn (LEDGER-REC-9).
  - c. Given six turns cut off, then three start, and each further one after another has shown text or a step; given one of them that cannot start, then it says why and five go on (LEDGER-REC-11).
  - d. Given the setting off and three cut off by a quit, then the notice counts three; "Go on with all" starts them; given "Show them", then All threads has those three.
  - e. Given `npm run dev` left running by a Codex turn and a helper at work, then the line names both, "Start npm run dev again" starts it in the same folder, and Codex's next message carries the sentence; given Trebell Native, then its next request equals today's (P-401).
  - f. Given a turn that is cut off, goes on, and is cut off so three times more within five minutes, then it is left to the person with the sentence.
  - g. Given a turn that waited for an approval, then its card is gone, the step reads Not run with the server's words (`APPROVAL_CUT_OFF`, `src/agent-thread-store.mjs:111`), and with the setting on the agent goes on and asks again.
  - h. Given the setting switched on in Settings, then it is on after a restart (LEDGER-SET-49).
  - i. Given a helper thread cut off while it wrote and the setting on, then it goes on by itself, and its reply reaches the first thread once; given the setting off, then its row in Work reads "Ended with a restart", and Continue in its conversation brings the reply after all.
- **Test hooks:** `data-tb="turn.end"` with `data-tb-state="restart"` and `data-tb-why="off|unknown|loop|failed"`; `data-tb="turn.restartSteps"`; `data-tb="conv.ended"` with `data-tb-count`; `data-tb="conv.endedAgain"` with `data-tb-id`; `data-tb="toast.restart"` with `data-tb-count`, `data-tb="toast.restartGoOn"`, `data-tb="toast.restartShow"`, `data-tb="toast.close"`; `data-tb="turn.notice"` with `data-tb-kind="restart"`; schemas `restartResult`, `turnRestart`.
- **Sources:** `src/restart-continuation.mjs:1-26`; `src/agent-thread-store.mjs:85-139`, `:284-337`; `src/agent-relay.mjs:2471-2549`; `src/codex-recovery-evidence.mjs:1-38`; `src/automations.mjs:1-45`; `ui/src/turn-support.js:155-190`; WIRE-COEXIST-04; WIRE-CONTINUE-01; REQUEST-KEPT-01; SETTINGS-GENERAL-01; LEDGER-REC-9, LEDGER-REC-11, LEDGER-SET-49.

## The harness

### RECOVERY-HARNESS-01 A harness that died, hangs or refuses, and starting the agent anew

- **Milestone:** M4.
- **What the person sees:** what is wrong with the program behind a thread stands in that thread, once, in plain words, with its own words under them and the next step beside them. The draft and the conversation stay in every case.

  | What happened | What the thread says | What Trebell Code does |
  |---|---|---|
  | it died while a turn ran | "Codex stopped: {the line in which it said why}", and Continue | it is started again with the next message or with Continue |
  | it died with nothing at work | the same under the last turn, "Your next message starts it again." | the same |
  | it does not start, three times in a row | "Codex does not start: {why}", with Try again | nothing more until a press |
  | it runs and does not answer | "Codex did not answer, so it was ended. Your next message starts a new one." | it is ended and a fresh one takes its place |
  | it has not said a word since the message, for a minute | the live line: "No word from Codex yet, 3m 10s" | it waits; Stop is there |
  | the same for 15 minutes | "Codex gave no answer for 15 minutes, so the turn was ended.", with Continue | the turn is stopped as Stop does it |
  | the connection to OpenAI broke in the middle of a Codex turn | a retry's line with its clock (CONV-RETRY-01) | after 5, 15 and 45 seconds Codex goes on from there; a reply that was finished is kept, and the turn is done |
  | OpenAI refuses a part of the conversation it kept, as after a change of account | "OpenAI does not take a part of this conversation that Codex kept under another account.", with "Go on in a fresh Codex" | nothing until the press |
  | the thread has outgrown its model, and compacting it failed | "This thread has grown past what {model} can take, and it could not be compacted.", with "Go on with a summary" | nothing until the press |

  "Go on in a fresh Codex" and "Go on with a summary" keep the thread. Its next turn begins with "A new session goes on here. It was given 42 of 61 earlier entries." (CONV-NOTICE-01), and the message that had failed is sent again by itself, once. That turn stands at once. While the summary is written and the new session begins, which can take half a minute, its working line reads "Handing over to Codex", and Stop ends it and leaves the offer standing. Where no summary can be written the session begins with what fits of the messages alone.

  **Start the agent anew,** by `/restart`, by `restartAgent` or in Log (PANEL-HARNESS-01), ends the thread's program, so that a new skill or plugin, a changed MCP server, a setting or an updated program counts. The conversation stays: "The agent starts anew with your next message." When something of it still runs, it asks first: "Start Claude Code anew?", "2 things it runs end with it: npm run dev, the helper Explore.", with "Leave it running", which has the keyboard, and "Start it anew".
- **States:** at work / silent for a minute and more / stopped by itself, with why / does not start / replaced / refused / outgrown / to start anew with the next message / starting.
- **Data:** a Codex that ends says why with one line picked out of what it wrote (`codexStopReason`, `src/codex-stop-reason.mjs:17-27`; `noteCodexAppServerExit`, `src/gui-server.mjs:2183-2195`), one that does not answer within 12 seconds is replaced (`src/codex-relay.mjs:5-11`); a harness that announced a retry and then said nothing for 15 minutes has its turn stopped (`watchRetry`, `src/agent-relay.mjs:2217-2270`; `watchCodexRetry`, `src/gui-server.mjs:1492-1504`), but one that never says a first word waits until Stop. A dropped connection fails a Codex turn (`codexErrorNotice`, `src/codex-messages.mjs:87-103`); a model without room is waited for already (WIRE-LIMIT-01). A thread that is too long is told to compact (`CLAUDE_THREAD_TOO_LONG`, `src/claude-agent-session.mjs:57`, `:644-648`). A conversation a harness lost is handed over to a fresh session (`src/harness-session-lost.mjs`, `beginHistoryHandoff`, `src/agent-relay.mjs:1954-1995`). Nothing starts an open thread's agent anew but switching its profile.

  S4-144:

  ```
  → {"id":84,"method":"trebell/thread/restartAgent","params":{"threadId":"th-41","endBackground":false}}
  ← {"id":84,"result":{"session":"none","entries":[]}}
  ← {"id":84,"error":{"code":-32000,"message":"Claude Code still runs 2 things here.","data":{"reason":"background-runs","entries":["bg-7","bg-9"]}}}
  → {"id":85,"method":"trebell/thread/freshSession","params":{"threadId":"th-41","turnId":"tu-9","why":"outgrown"}}
  ← {"id":85,"result":{"turn":{"id":"tu-10","status":"inProgress"},"given":{"entries":61,"fit":42,"summary":true}}}
  ```

  The end of a turn has `error.harness`, `{"what":"died","said":"…","tries":1,"offers":"fresh"}`: `what` is `died`, `no-start`, `no-answer`, `silent`, `refused` or `outgrown`, `offers` `fresh`, `summary` or null. `silent` and its clock before the end come as a phase, `{"kind":"silent","sinceMs":…}` (WIRE-PHASE-01). A wait after a broken connection is a retry of the turn (`trebell/turn/retry`, WIRE-RETRY-01) that begins with a transport error of Codex's (`codexErrorNotice`, `kind` `transport`), and a turn that counts as finished though its connection broke has `brokenAfter` true. While a fresh session is made ready its turn has the phase `{"kind":"handover","sinceMs":…}` (WIRE-PHASE-01).
- **Rules:**
  - **Died:** the line it wrote about the reason stands there, not its hint for developers, in one row however often it is tried again (LEDGER-REC-7). Another thread's turn goes on with its live words, also when both ran on one program (LEDGER-REC-6). With nothing at work it is not started again until it is needed.
  - **Three starts** that fail one after the other end the tries, with why and Try again, and the turn no longer shows as running (LEDGER-REC-6). A harness that is signed out, switched off or not there says that instead (HARNESS-STATE-01).
  - **Silence** counts from the message and ends with the harness's first sign of work: words, a thought, a step, a retry, a count of tokens, a question. The clock stands still while the turn waits for the person and while the computer sleeps, and starts again with each message that goes into the turn. It is for every harness but Trebell Native, whose own waits have their limits and stay as they are.
  - **A broken connection** of Codex is waited for as a model without room is (WIRE-LIMIT-01): the turn stays open, Stop ends the wait, and going on adds no message. A turn whose final reply was whole as the connection broke counts as finished, with the quiet line "The connection broke after this was written." After the third wait it fails with OpenAI's words.
  - **Refused:** it is told by OpenAI's own code for it (`invalid_encrypted_content`) on two tries of the same turn, never guessed from other words. A press begins a new Codex conversation behind the same thread and hands it what AGENTS-HAND-01 hands over. Every message in such a thread would fail otherwise.
  - **Outgrown:** "Go on with a summary" is there once a compaction has failed, or the harness has none; before that the line offers "Compact the thread's context" (CONV-COMPACT-01). The new session gets what AGENTS-HAND-01 hands over, and above it a summary of what did not fit, written by the model for short texts where one is picked (PROVIDER-TEXTS-01). In Trebell Native the line offers a fresh start instead (CONV-FRESH-01).
  - These presses begin a turn, so each says beforehand that a message goes: "Your last message is sent again with it."
  - **Start the agent anew** is refused while a turn runs: "Wait for the turn to end, or stop it." It sends nothing to a model by itself. What was allowed for the session ends with it, and so do the first harness's helpers. The model, the level, the folder and the goal stay; a goal the harness kept is set again with the next message, as after a fresh start (GOAL-RUN-01). For Trebell Native the next turn reads its MCP tools and settings again, and its request is otherwise the same.
  - It does what a changed server does by itself in a thread whose harness takes changes only with a new session (CONNECT-REACH-01).
  - A failure with several causes shows the first that applies in the order of the table. "What happened" leads to it in Log (CONV-ERROR-01, PANEL-LOG-01).
- **Checks:**
  - a. Given a Codex app-server ended by hand in a turn after it wrote `Error: config.toml: invalid value`, then the thread says "Codex stopped: config.toml: invalid value", the draft stays, Continue goes on in a new one, and a second thread's turn streamed on meanwhile (P-741, LEDGER-REC-6, LEDGER-REC-7).
  - b. Given one that takes connections and answers nothing, then after 12 s it is ended, the thread says so, and the message goes to a fresh one (P-742).
  - c. Given a stand-in that cannot start, then three tries are made, then the thread says why with Try again, and its row does not show as at work.
  - d. Given a harness that takes the message and says nothing, then the live line counts from one minute on, and after 15 minutes the turn ends with the sentence and Continue; given one that thinks aloud in the 14th minute, then it goes on (P-479).
  - e. Given a Codex turn whose connection breaks after its final reply, then the turn is done with the reply; given it breaks in the middle of a step, then a clock of 5 s stands there, and Codex goes on in a turn without a message; given three breaks more, then it fails (P-480).
  - f. Given a thread whose turns fail with `invalid_encrypted_content`, then after the second the sentence stands there, and "Go on in a fresh Codex" sends the last message to a new conversation that knows what was said (P-481).
  - g. Given a Claude Code thread that cannot be compacted, then "Go on with a summary" begins a session that is given the newest messages whole and a summary of the rest, and the thread keeps its turns (P-482).
  - h. Given a new skill in the folder and `/restart`, then the next message's session has it, and the messages before are known to it; given `npm run dev` left running, then the question names it (P-393).
  - i. Given Trebell Native and `/restart`, then its next request equals that of a thread that was only opened again.
  - j. Given "Go on with a summary" and a model for short texts that takes 20 s, then the working line reads "Handing over to Claude Code" until the new session answers; given Stop meanwhile, then no message went and the offer stands there again; given that model out of reach, then the session begins with the newest messages and no summary.
- **Test hooks:** `data-tb="turn.error"` with `data-tb-what="died|no-start|no-answer|silent|refused|outgrown"`; `data-tb="turn.goFresh"` with `data-tb-kind="fresh|summary"`; `data-tb="turn.live"` with `data-tb-state="silent"`; `data-tb="conv.agentAnew"`; `data-tb="dialog.restartAgent"`; `data-tb="log.restartAgent"`; schemas `restartAgentParams`, `freshSessionParams`, `freshSessionResult`, `turnHarnessError`.
- **Sources:** `src/codex-stop-reason.mjs:1-27`; `src/codex-relay.mjs:1-12`; `src/gui-server.mjs:1474-1504`, `:1536-1546`, `:2178-2195`; `src/codex-threads.mjs:225-270`; `src/agent-relay.mjs:951-954`, `:1954-1995`, `:2205-2275`; `src/claude-agent-session.mjs:57`, `:644-648`; `src/harness-session-lost.mjs:1-16`; `ui/src/App.jsx:765`; HARNESS-STATE-01; AGENTS-HAND-01; WIRE-LIMIT-01; LEDGER-REC-6, LEDGER-REC-7.

### RECOVERY-NETWORK-01 A change of network, and a network with a certificate of its own

- **Milestone:** M4.
- **What the person sees:** after a change of Wi-Fi, a VPN that comes or goes, or a night of sleep, an agent at work goes on within seconds. While it does the live line says "The network changed. Codex is connecting again." With no network at all it says "Waiting for the network", and the turn goes on when it is back.

  On a company's network that reads encrypted traffic with a certificate of its own, everything works that works in the browser there, with nothing to set. Where a certificate is not trusted, the failure names it: "The certificate of api.openai.com was made by “Acme Proxy”, which this computer does not trust."
- **States:** connected / the network changed, connecting again / no network / a certificate that is not trusted, with its maker.
- **Data:** Trebell Native sends a request that failed on the network again by itself (CONV-RETRY-01). Nothing tells Codex, Claude Code or another harness that the network changed, so a request over a connection that is gone waits for minutes. Trebell Code trusts the list of authorities built into its runtime alone, unless the person sets a variable by hand (`NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`; `src/runtime-environment.mjs:9`; `ProviderManager`'s `fetch`, `src/provider-manager.mjs:688-705`).

  S4-145:
  - **Certificates.** As it starts, the server adds the authorities this computer trusts to those of its runtime (`tls.getCACertificates("system")`, `tls.setDefaultCACertificates`), so all its own requests follow the computer: providers, updates, code hosts, web MCP servers, usage. For the programs it starts it writes the added ones into `certificates.pem` in its folder and names that file in `NODE_EXTRA_CA_CERTS`, and in `SSL_CERT_FILE` a second one with all of them, each only where the person has not set it. The main process's updater follows the computer already.
  - **A change of network.** While a turn runs, and only then, the server looks every two seconds at this computer's addresses (`os.networkInterfaces()`), and the main process tells when the computer woke (`{"do":"network","facts":{"woke":true}}`). An address that is gone is a change; one more is not. The live line gets it as a phase, `{"kind":"network","state":"changed","sinceMs":…}`, `state` `changed` or `none` (WIRE-PHASE-01), until the harness shows a sign of work or the network is back.
- **Rules:**
  - After a change Trebell Native's open request is given up at once and sent again as after any drop, with nothing else in it. A harness is given 20 seconds to show a sign of work. If it shows none and no step of the turn is open, its turn is stopped and carried on, as with Continue, once for a change (WIRE-CONTINUE-01). One whose step still runs is left alone until that ends.
  - A turn is never ended for a change of network. With no address left but this computer's own, nothing is stopped or sent: the live line waits, and the 15 minutes of RECOVERY-HARNESS-01 do not count.
  - Windows speak with the server inside this computer, so no change of network touches them.
  - A linked computer that comes into reach again is asked anew by the next message or by Test, never by itself (PROJECT-ENV-01). A web MCP server is asked anew with its next call.
  - Trust is only widened by what the computer trusts itself. There is no switch that takes any certificate, and none is offered in a failure.
  - Git and the code hosts' programs keep their own settings, as in a terminal.
  - What is sent to a model is the same; only who is trusted changes. The certificates are read once at the start.
- **Checks:**
  - a. Given a Codex turn that waits for OpenAI and an address of this computer that goes away, then within 25 s the turn goes on, with one line that says why and no message added; given it writes on within 20 s by itself, then nothing is stopped (P-478).
  - b. Given a turn with `npm test` running and a change, then the command runs on, and the turn after it.
  - c. Given a new address beside the old one, as a VPN that sends only some of the traffic, then nothing happens.
  - d. Given an authority that this computer trusts and Trebell Code's runtime does not, then a request of Trebell Native, the look for a new version, a web MCP server and a stand-in harness written in Node all go through (P-475).
  - e. Given one nobody trusts, then the turn's line names the server and the maker, and a second request is not made without the check.
  - f. Given `NODE_EXTRA_CA_CERTS` set by the person, then every program started gets theirs.
  - g. Given no turn at work, then the addresses are not looked at.
- **Test hooks:** `data-tb="turn.live"` with `data-tb-state="network"`; `data-tb="turn.error"` with `data-tb-what="certificate"`; the server's tests stand in for the addresses, the clock and a server with a certificate of its own.
- **Sources:** `src/provider-manager.mjs:688-705`; `src/runtime-environment.mjs:4-10`, `:135-136`; `src/connect-attempt-timeout.mjs:1-12`; `src/provider-long-request-fetch.mjs:1-60`; `src/agent-relay.mjs:955-960`; WIRE-RETRY-01; WIRE-PHASE-01.

## The computer

### RECOVERY-ROOM-01 A computer that runs low, and a full disk

- **Milestone:** M4.
- **What the person sees:** when memory, the disk or the processor is nearly used up while an agent works, a line in the notices lane says so and names who takes the most: "Memory is nearly used up, 0.7 GB of 16 GB are free. Claude Code in “Fix the parser” takes 3.1 GB. Codex in “Write the docs” takes 1.2 GB." Its words lead to the page Running (AGENTS-RUNNING-01). "Stop one" lists the agents with what each takes, and a press on one asks as "End it" does there. "Later" puts the line off: for an hour, until tomorrow, or until this is over.

  | What | It is low when | It is over when |
  |---|---|---|
  | memory | under 6%, or under 1 GB, can be had for 30 seconds | 12% and 2 GB can be had for 30 seconds |
  | the disk that holds Trebell Code's folder, or a folder an agent works in | under 2 GB are free | 3 GB are |
  | the processor | over 95% for two minutes, half of it by what Trebell Code and its agents started | under 80% for a minute |

  **After the computer stood still** for ten seconds and more, the line says it once: "This computer stood still for 48s, until 14:02.", with who took the most before it.

  **On a full disk** nothing is thrown away: "The disk H: is full. What your agents write is held until there is room." A turn that runs goes on for as long as what it writes can be held in memory, and a new message is not taken: "The disk is full, so this could not be kept. It stays here." Once there is room all that was held is written, and the line goes by itself.
- **States:** enough / low, with what / put off / full / over. After standing still: said once.
- **Data:** the classic's Runtime shows numbers and warns of nothing; its processor reads 0% on Windows, always, and its disk is the one for temporary files (`statsSnapshot`, `src/gui-server.mjs:536-557`). A write to the threads' file that fails for want of room fails whatever asked for it.

  S4-146. While an agent works the server looks at the memory and the disks every 30 seconds (every two minutes at Sparing, every 10 seconds at Full speed, SETTINGS-BACKGROUND-01), which reads no process, and at the processor with the same look. Once something is low it reads the programs as AGENTS-RUNNING-01 does (S4-74). A window whose hello takes the feature `room` gets each change:

  ```
  ← {"method":"trebell/room/changed","params":{"room":{"atMs":1766550000000,"low":["memory"],"full":null,"memory":{"free":700000000,"all":17100000000},
     "disks":[{"of":"H:","free":41000000000,"all":510000000000}],"processor":{"used":34},"stoodStillMs":null,
     "most":[{"id":"pr-4102-1766549000","name":"Claude Code","threadId":"th-41","memory":3100000000,"processor":6}],"later":null}}}
  → POST /api/room {"later":"hour"}     "tomorrow", "over", or null to have it back
  ← {"room":{…}}
  ```

  That it stood still is known by a clock of the server's that ticks once a second while an agent works: a gap of over ten seconds that is no sleep of the computer (S3-19).
- **Rules:**
  - **First Trebell Code makes room itself:** when memory is low it puts the pages of Browser that are out of sight to rest, but for those BROWSER-TAB-01 keeps awake, as one with words of the person's in it, lets go every harness that has nothing to do (PERF-REST-01), and forgets the threads it keeps read. Only when that was not enough does the line come, 30 seconds later.
  - Nothing an agent runs, no terminal and no program of the person's is ever ended by itself.
  - Agents are not told of it.
  - It is said while an agent works, or while the disk is under 200 MB. It comes once, and again only after it was over or the time of "Later" has passed. "Until tomorrow" ends at 6:00.
  - With no window in front an alert says the same, once, without buttons (DESKTOP-NOTIFY-01). "Say when this computer runs low" (`alerts.room`) turns the line and the alert off; that the disk is full is said all the same, since words could be lost.
  - **While the disk is full** the server tries to write again every ten seconds. It holds up to 64 MB. When that is used up, running turns are stopped, and each says "The disk is full, so this turn was stopped. What it wrote until then is kept.", once there is room. A setting that cannot be kept says so in its row (SETTINGS-SAVE-01). The log and the copies of the threads' file give way first: the copies but for the newest one are offered for deleting, "Delete 2 older copies, 4.8 GB".
  - What is held is lost when Trebell Code ends. So quitting and an update ask first and say how much it is, also with "Quitting while agents work" off (DESKTOP-START-01, DESKTOP-UPDATE-01).
  - In a WSL system or on a linked computer the numbers of that place count for its threads, and the line begins with its name: "On dev: Memory is nearly used up, 0.2 GB of 8 GB are free." They are asked for only while an agent works there, once a minute.
  - The notice stands behind what failed and before an update (LAYOUT-NOTICES-01), in the main window alone. It is read out once. At 480 px it has its sentence without the names, and its two buttons.
  - At idle nothing is looked at (PERF-P6). A look takes the server under a millisecond.
- **Checks:**
  - a. Given 0.7 GB free of 16 for 30 s while two agents work and three pages are out of sight, then the pages rest first; given it is as low half a minute later, then the line names both agents with what they take, the larger one first (P-505).
  - b. Given "Stop one" and Claude Code picked, then the question names its thread, and after it that turn is over and the line goes once there is room.
  - c. Given "For an hour", then nothing is said for an hour, also after a reload and in a second window; then it is, if it still is so.
  - d. Given a processor at 100% by a program of the person's own, then nothing is said; given it by an agent's build for two minutes, then it is.
  - e. Given the server held for 48 s with an agent at work, then the line says so once; given a sleep of an hour, then it does not.
  - f. Given a disk that refuses each write for want of room, then a running turn goes on and shows its words, a new message stays in the message box with the reason, and with room again both turns' words are there after a restart.
  - g. Given Windows and a busy processor, then the share is not 0, in the classic's Runtime too.
  - h. Given nothing at work, then no look is made for ten minutes.
  - i. Given low memory and a page out of sight with a half-filled form, then the page stays awake and its words are there; given a full disk with words held, then Quit asks first and names how much.
- **Test hooks:** `data-tb="notice"` with `data-tb-kind="room"` and `data-tb-what="memory|disk|processor|stood-still|full"`; `data-tb="room.stop"`, `data-tb="room.stopItem"` with `data-tb-id`; `data-tb="room.later"`, `data-tb="room.laterItem"` with `data-tb-value="hour|tomorrow|over"`; `data-tb="room.copies"`; `settings.row` with `data-tb-setting="alerts.room"`; schemas `roomChangedParams`, `roomParams`; the server's tests give it the numbers.
- **Sources:** `src/gui-server.mjs:536-557`; `ui/src/components/RuntimeSurface.jsx:34`; `src/sqlite-agent-thread-store.mjs:88-103`; `src/antigravity-runtime-installer.mjs:167-220`; AGENTS-RUNNING-01; BROWSER-TAB-01; PERF-REST-01; LAYOUT-NOTICES-01; SETTINGS-BACKGROUND-01.

## The log, the files, and what must not stay

### RECOVERY-LOG-01 The log in files, and letting an agent find out what is wrong

- **Milestone:** M4.
- **What the person sees:** "Log files" in About, under More, says where they are and how much they hold, "14 days, 38 MB", with three buttons:

  - **Open the folder** shows them in the file manager. In a browser tab the row has the path with Copy instead.
  - **Gather a report** puts what helps with a fault into one text file in Downloads, and says so: "The report is in Downloads: trebell-report-2026-12-25.txt, 1.2 MB. Read it before you send it anywhere.", with Open and Show in folder.
  - **Let an agent look for the fault** opens a new draft of a General chat, at Read only, with the words "Something is wrong with Trebell Code: " and the keyboard behind them, the report as a chip, and a text that tells the agent how to go about it. The person says what happened and presses Send. The agent asks what it needs to know, reads the report, looks for the fault among those that are known, and writes a report to hand in. It changes nothing and sends nothing; its last words lead to the page where the person posts it.

  From a terminal `trebell doctor` looks whether everything is there, also when Trebell Code does not start:

  | It looks at | It says, for example |
  |---|---|
  | Trebell Code's folder: there, and can be written | Folder: H:/home/.trebell-code, can be written |
  | the file with the threads: opens, its number, damaged or not | Threads: 1,840, in order |
  | the settings | Settings: line 14 cannot be read |
  | the port | Port 3210: used by node (7312) |
  | each harness: there, its version, signed in | Codex 0.142.0, signed in |
  | the last start, when it failed | Last start failed at 14:02: the port was taken |
  | the last errors of the log | |

  It ends with 0 when all is well, else with 1. `trebell doctor --ask` starts one of the person's harnesses in that terminal, held to reading, with the same report and the same words.
- **States:** the row: reading / read / the folder cannot be opened, with why. A report: being gathered / there / could not, with why.
- **Data:** what a harness did is kept already in the threads' file, the newest 5,000 events or 8 MB, with keys taken out (`src/event-journal.mjs:11-12`, `:46-141`), and Log shows it (PANEL-LOG-01). What Codex prints, what Trebell Code says of itself and what the desktop writes live in memory alone and go with the program (`relayLog`, `src/gui-server.mjs:786-807`; `console.error` in `desktop/main.mjs`).

  S4-147. One file a day in `logs` in Trebell Code's folder, `trebell-2026-12-25.log`, a line for each thing that happened:

  ```
  14:02:11.204 server   error  codex/work th-41  exited with code 1: Error: config.toml: invalid value
  14:02:11.310 desktop  info   the window w-1 was loaded again: crashed
  14:02:13.018 window   error  w-1  TypeError: Cannot read properties of undefined (reading 'turns')
  ```

  The server's process writes it, for itself, for the harnesses' own words, for the main process (over the road) and for the windows (`POST /api/log`, at most 20 lines a minute from each). Until the server stands, and when it does not, the main process writes the same file itself.

  `POST /api/log {"job":true,"do":"gather"}` starts the job `log.gather` (SETTINGS-JOB-01), whose `result` is `{"path":"C:/Users/ada/Downloads/trebell-report-2026-12-25.txt","bytes":1258291}`. The report has the facts and the health of SETTINGS-REPORT-01, what `trebell doctor` finds, every error of the last three days with the 20 lines before it, and the ends of the last turns that failed, without their words.
- **Rules:**
  - A line has a time, who says it, how bad it is, the harness and its profile by their ids, the thread by its ID, and one sentence. Never what was written to or by an agent, what a step printed, a file's content, or a value of a setting.
  - Every line has its keys taken out and the home folders written as `~` before it is written (`redactSecretText`, `redactHomes`, `src/secret-redactor.mjs:584`). In the report names, paths and addresses go too, as in the facts.
  - A file holds 10 MB at most: a program that prints without end is cut to 200 lines a minute, with a line that says how many were left out. Files go after 14 days, or when all together hold over 100 MB, the oldest first. A log that cannot be written stops nothing.
  - The draft for the agent goes to the harness and model a new thread would have (PROVIDER-START-01), held to Read only. The text it gets names what stands where in the report, the page of known faults (`bugs` in `package.json:12-14`), what it must not do, and how a report reads: what happened, what was expected, how to see it again, the versions.
  - Without a harness that is signed in the button is off: "None of your harnesses is ready."
  - `--ask` takes the first of the person's harnesses that is there and has a way to be held to reading (`codex --sandbox read-only`, `claude --permission-mode plan`), and says which before it starts.
- **Checks:**
  - a. Given Codex printing an error and Trebell Code quit, then the line is in the day's file after the next start, with its time and without the key it printed (P-504).
  - b. Given "Gather a report" in a home with a project "acme" and an address of mail in an error, then the file in Downloads holds neither, and has the error with its 20 lines.
  - c. Given a harness that prints 10,000 lines in a minute, then 200 are written and one says 9,800 were left out.
  - d. Given files of 20 days, then those over 14 are gone at the next start.
  - e. Given "Let an agent look for the fault", then a General chat's draft at Read only has the words and two chips, nothing was sent, and after Send the agent's steps read and ask, and none writes (P-699).
  - f. Given a threads' file with a damaged page and Trebell Code not running, then `trebell doctor` says so, ends with 1, and changed nothing.
  - g. Given a browser tab, then the row has the path with Copy.
- **Test hooks:** `settings.row` with `data-tb-setting="about.log"`; `data-tb="about.logFolder"`, `data-tb="about.logGather"`, `data-tb="about.logAsk"`; `data-tb="job"` with `data-tb-job="log.gather"`; `data-tb="about.logOpen"`, `data-tb="about.logShow"`; schema `logParams`; the tests read the day's file.
- **Sources:** `src/event-journal.mjs:1-141`; `src/agent-log.mjs:1-40`; `src/gui-server.mjs:786-807`, `:4378`, `:4405`; `src/secret-redactor.mjs:584`; `src/trebell.mjs:86-96`; `package.json:12-14`; SETTINGS-REPORT-01; PANEL-LOG-01; DESKTOP-COMMAND-01.

### RECOVERY-FILES-01 Settings that are linked, and a power cut

- **Milestone:** M4.
- **What the person sees:** nothing, which is the point. A person who keeps Trebell Code's settings in a folder that is shared between computers, with a link where Trebell Code looks for them, still has that link after a change in Settings. A power cut right after a change loses neither the file nor what stood in it before.
- **States:** saved / tried again / not saved, which the setting's row says (SETTINGS-SAVE-01).
- **Data:** a save writes a new file beside the old one and puts it in its place (`writeJsonFile`, `src/json-file.mjs:23-28`), so a link is replaced by a file, and the new one may still be on its way to the disk when the power goes. After that it can hold nothing but zeros, which reads as a first start (`readJsonObjectFile`, `:10-19`).

  S4-148, in `writeJsonFile`, for all files kept that way (`ui-state.json`, the key files, `desktop-prefs.json`): the path is followed to the file it leads to (`realpath`), the new file is made beside that one and brought to the disk (`fsync`) before it takes its place, and on macOS and Linux the folder too.
- **Rules:**
  - A link that leads nowhere is not replaced: the save makes the file it names when its folder is there, else it fails with `setting-not-saved` and `link-gone`, which the row says as "The link to your settings leads to a folder that is not there."
  - A program that holds the file for a moment, as one that shares folders does, is waited for: five tries within a second, then the save has failed and says why.
  - A file that another program changed since it was read is read again first, and the save changes only what the person changed. When both changed the same setting, the person's stands.
  - The rights of the file stay as they were (0600 for keys).
  - The new UI's own words and drafts are the browser's to keep, not in these files.
  - Waiting for the disk takes a few milliseconds and never holds a turn: saves of one file go one after the other, the last one for several at once.
- **Checks:**
  - a. Given `ui-state.json` as a link into a shared folder, when a setting is changed, then it is still a link, the file it leads to has the change, and no other file is left there (P-721).
  - b. Given a disk that loses all that was not brought to it, stopped after each step of a save, then either the old file or the new one is there whole.
  - c. Given a program that holds the file for 300 ms, then the save goes through; given for ten seconds, then the row says why and the old value stands.
  - d. Given another program that added a theme while Trebell Code ran, then a change of the clock keeps that theme.
- **Test hooks:** none in the UI; the file's tests run on a stand-in for the disk, on each of the three systems.
- **Sources:** `src/json-file.mjs:1-28`; `src/trebell-state.mjs:268-273`; `src/provider-manager.mjs:840-843`; `desktop/desktop-prefs.mjs:1-22`; SETTINGS-SAVE-01.

### RECOVERY-END-01 Nothing stays running after its thread or Trebell Code ended

- **Milestone:** M4.
- **What the person sees:** nothing of an agent's stays behind. Archiving or deleting a thread, quitting, a crash and an update end every program that Trebell Code, its harnesses and their commands started, on every system. What a crash left all the same is ended at the next start, and the log says what it was. A window program that was started, an editor or a browser, goes on.
- **States:** a program: runs / asked to end / ended / ended by force / left by a crash and ended at the next start.
- **Data:** on Windows a harness ends with all it started (`taskkill /T /F`, `src/acp-client.mjs:160-186`; `stopChildProcess`, `src/gui-server.mjs:315-340`; `terminateProcessTree`, `src/agent-runtime-manager.mjs:158-167`). On macOS and Linux the harness's own program alone is ended, but for Muse Code's (`stopMuseProcessTree`, `src/muse-host.mjs:189-210`). No record is kept of an OpenCode server, so a crash can leave one (`src/opencode-agent-session.mjs:103-108`). Terminals end with the server, also when it crashed (`ownerGone`, `src/terminal-worker.mjs:126-138`).

  S4-148:
  - On macOS and Linux every program Trebell Code starts leads a group of its own (`detached`), and the group is ended: asked first, and by force two seconds later. One helper does it for all (`src/program-end.mjs`), Muse Code's way.
  - `programs.json` in Trebell Code's folder lists what runs, as it is started and as it ends: `{"pid":4102,"startedAtMs":1766549000000,"name":"opencode serve","of":"th-41","boot":"…"}`. At the next start each that still runs, with the same number and the same start, and was of an earlier boot, is ended with what it started. A number that was given to another program meanwhile has another start and is left alone.
- **Rules:**
  - What goes with what: a thread's archive or deletion ends its harness and what it left running (AGENTS-BACKGROUND-01), its terminals by TERMINAL-KEEP-01; quitting and an update end all; a harness that rests has nothing running (PERF-REST-01).
  - Quitting asks everything to end at once and waits 5 seconds, 12 for a project's action, whose servers may have something to finish; what is left is ended by force. All of it is over within 15 seconds.
  - What a crash of the server leaves: programs whose input is the server's end with it; the others at the next start, before anything new is started. When the server alone is started again (RECOVERY-START-01) that happens at once.
  - In a WSL system and on a linked computer a program is started by a line that ends it once its input is gone, so a lost connection leaves none either.
  - A program that nobody of Trebell Code started is never ended.
  - A program that cannot be ended is named in the log and, while its thread shows, in Work: "“npm run dev” could not be stopped." (AGENTS-BACKGROUND-01).
- **Checks:**
  - a. Given an OpenCode thread on Linux whose agent started a web server, when the thread is archived, then neither is there (P-390).
  - b. Given the server's process ended by force with a Codex, a Claude Code and an OpenCode thread at work, then after the next start none of the old programs runs, and an editor opened from a terminal does.
  - c. Given a number of `programs.json` that another program has now, then that one is not touched.
  - d. Given Trebell Code quit with 12 programs at work, one of which takes no notice, then all are gone within 15 seconds.
  - e. Given a linked computer whose connection breaks, then its harness is gone there within ten seconds.
- **Test hooks:** none in the UI; the server's tests start programs of their own on each system and read the process list and `programs.json`.
- **Sources:** `src/acp-client.mjs:160-186`; `src/opencode-agent-session.mjs:103-108`; `src/muse-host.mjs:180-210`; `src/agent-runtime-manager.mjs:158-167`; `src/gui-server.mjs:315-340`; `src/terminal-worker.mjs:126-138`; `src/claude-agent-session.mjs:976-1000`; `src/windows-process-tree.mjs:47-114`; AGENTS-BACKGROUND-01; TERMINAL-KEEP-01.

### RECOVERY-SAID-01 An error stays until it was read

- **Milestone:** M4.
- **What the person sees:** what went wrong stays where it stands until it is over, until the person tries again, or until they close it. Nothing else takes it away: not another theme, not another size of the window or of the text, not the panel opened or closed, not another thread and back.
- **States:** shown / gone with its cause / gone with the next try / closed by the person.
- **Data:** each error's own item: the setting's row (SETTINGS-ERROR-01), the panel (PANEL-FAIL-01), the note line (COMPOSER-SENT-01), a thread's end (CONV-ERROR-01), the header (LAYOUT-HEADER-01), the notices lane (LAYOUT-NOTICES-01), the small notice (DESKTOP-NOTIFY-01). In the classic a draw of the whole window took an action's error away once (`ui/e2e/workspace-header.spec.js`).
- **Rules:**
  - An error is kept by what it is about, a thread, a folder, a setting, not by the place that shows it. Shown again, it stands there again.
  - Only the toast that says something was done goes by its own time. A failure never does.
  - It is read out once, and not again when it is drawn anew.
  - It goes when the thing it was about works, also when that happened elsewhere.
  - An error of a thread that was left is there on the way back while the window is open; that of a turn is part of the turn and always there.
  - Its words can be marked and copied.
  - In a browser window that is loaded again the errors of actions are gone, those of turns and settings stand.
- **Checks:**
  - a. Given a rename the server refused and the theme changed by its key, then the sentence beside the title is still there (LEDGER-REC-12).
  - b. Given a commit that failed in Git, the panel closed and another thread read for a minute, then the reason is there when Git shows again for that folder.
  - c. Given an error in the note line and the window made 480 px wide, then it is there, whole.
  - d. Given an error that stands, then a screen reader hears it once in all of a.
- **Test hooks:** those of the items named; a test counts the announcements.
- **Sources:** `ui/e2e/workspace-header.spec.js`; SETTINGS-ERROR-01; PANEL-FAIL-01; LAYOUT-HEADER-01; LEDGER-REC-12.

## What loads when, and what is measured

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| The start page's failures and repairs | from the start page's own file | with DESKTOP-START-01's 6 KB | a failed start says so within 2 s of failing | RECOVERY-START-01 |
| What a broken window says, and its report | LAYOUT-ERROR-01's own code, in the first load | 1 KB more | a dead page is back within 2 s | RECOVERY-WINDOW-01 |
| The lines after a restart, a harness that failed, the question before it starts anew | the first thread that has one | 4 KB together | up to three turns go on within 5 s of the start | RECOVERY-RESTART-01, RECOVERY-HARNESS-01 |
| The notice of a computer that runs low, with its two menus | the first such notice | 2 KB | a look takes the server under 1 ms, and none is made at rest | RECOVERY-ROOM-01 |

At idle nothing of this asks for anything (PERF-P6). The log's writing takes at most 1% of one core with three agents at work.

## The server and desktop work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-141 | One opening of the threads' file with its number and `needs`; copies before a change, repair, bringing a copy back; a start that fails with its code; the server started again | RECOVERY-START-01 |
| S4-142 | Windows that died or hang loaded again, with pauses; a graphics driver that fails without ending the app, and drawing without the card | RECOVERY-WINDOW-01 |
| S4-143 | Turns carried on by the server without a window, three at a time; `error.restart`, `endedWithRestart`, `GET` and `POST /api/restart` | RECOVERY-RESTART-01 |
| S4-144 | `trebell/thread/restartAgent`, `trebell/thread/freshSession`; a first word that never comes; a broken connection of Codex waited for; `error.harness` | RECOVERY-HARNESS-01 |
| S4-145 | The computer's own certificates, for the server and what it starts; a change of network | RECOVERY-NETWORK-01 |
| S4-146 | `trebell/room/changed`, the hello's feature `room`, `POST /api/room`; a full disk held out | RECOVERY-ROOM-01 |
| S4-147 | The log in files, `POST /api/log` with the job `log.gather`, `trebell doctor` in full | RECOVERY-LOG-01 |
| S4-148 | Saves that keep a link and survive a power cut; groups of programs, `programs.json`, what a crash left ended at the next start | RECOVERY-FILES-01, RECOVERY-END-01 |

S4-134, the server in a process of its own, which S4-141 and S4-142 stand on, is PERF-P12's. No new package comes with this chapter.

## Later

- **With the classic UI:** its windows are loaded again like the new one's; its Runtime gets the right share of the processor. What else stands here it does not show, and it goes on carrying Codex's turns on by itself while it is open.
- **M5:** the look of the start page and of every failure in each theme, size and zoom.

## Carried

| Row or feature | Carried by |
|---|---|
| LEDGER-REC-6 | RECOVERY-HARNESS-01 |
| LEDGER-REC-7 | RECOVERY-HARNESS-01 |
| LEDGER-REC-9 | RECOVERY-RESTART-01, with WIRE-COEXIST-04 and WIRE-CONTINUE-01 (M2) |
| LEDGER-REC-11 | RECOVERY-RESTART-01 |
| LEDGER-REC-12 | RECOVERY-SAID-01 |
| LEDGER-SET-49 | SETTINGS-GENERAL-01 (M3), with RECOVERY-RESTART-01 |
| P-334 | RECOVERY-START-01 (S4-141) |
| P-341 | RECOVERY-START-01 (S4-141) |
| P-384 | RECOVERY-WINDOW-01 (S4-142) |
| P-390 | RECOVERY-END-01 (S4-148) |
| P-393 | RECOVERY-HARNESS-01 (S4-144) |
| P-401 | RECOVERY-RESTART-01 (S4-143) |
| P-475 | RECOVERY-NETWORK-01 (S4-145) |
| P-476 | RECOVERY-WINDOW-01 (S4-142), with PERF-P12 |
| P-478 | RECOVERY-NETWORK-01 (S4-145) |
| P-479 | RECOVERY-HARNESS-01 (S4-144) |
| P-480 | RECOVERY-HARNESS-01 (S4-144) |
| P-481 | RECOVERY-HARNESS-01 (S4-144) |
| P-482 | RECOVERY-HARNESS-01 (S4-144) |
| P-504 | RECOVERY-LOG-01 (S4-147) |
| P-505 | RECOVERY-ROOM-01 (S4-146) |
| P-699 | RECOVERY-LOG-01 (S4-147) |
| P-721 | RECOVERY-FILES-01 (S4-148) |
| P-741 | RECOVERY-HARNESS-01 |
| P-742 | RECOVERY-HARNESS-01 |
| P-744 | RECOVERY-RESTART-01 (S4-143) |
| P-790 | RECOVERY-WINDOW-01, LAYOUT-ERROR-03 (M1) |
| P-858 | RECOVERY-WINDOW-01, as it is |
| P-859 | RECOVERY-WINDOW-01, LAYOUT-ERROR-01 (M1) |
| P-860 | LAYOUT-ERROR-02 (M1), with RECOVERY-START-01 |
