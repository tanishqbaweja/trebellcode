# Window work: what the classic window does besides drawing

The classic window does real work beside showing threads. It builds the parameters of every new thread and turn, answers some of the agent's calls of Trebell's tools, accepts file changes by itself in Auto-accept edits, chooses desktop notifications, plans verification after a turn, settles and wakes threads, keeps Trebell's own follow-up queues and continues Codex turns after a restart. Once a second UI talks to the same server, work a window does runs once in every window that is open, or not at all while no classic window is open. This file lists every piece of it, so that each gets one home.

**Changelog.**

- 2026-12-13 (R1-3): WW-NEW-1 and WW-NEW-6 cite the code where S1-4a moved it (`permissionPreset`, `harnessThreadOptions` and `threadStartParams` in `src/thread-start-params.mjs`, which `createThreadFor` calls), and WW-SEND-19 the code where S1-4b moved it (`turnStartParams` with `harnessTurnOptions`, `turnSandboxPolicy`, `turnToolNamespaces` and `turnInput` in `src/turn-start-params.mjs`, which `startTurn` calls; `inputsFor` calls `turnInput`), with the recorded rows in `tests/goldens/thread-start/` and `tests/goldens/turn-start/`. Their lines are as of `land-218` at `5262daff`; the other rows keep the lines of `d68e715`. The behaviour is unchanged. Reason: S1-4a, S1-4b.
- First written in L1-3.

It lists every branch of `handleServerRequest`, `handleNotification`, `createThreadFor` and `startTurn` in `ui/src/App.jsx`, the follow-up queue effect, every timer and interval the window runs, and the helpers they call, and then the other window work found on the way. Each row says:

- **What** the window does, in plain words.
- **Where**: the file and lines as of `land-218` at `d68e715`. Files of the window are named by their base name (all are under `ui/src`, the components under `ui/src/components`); server and desktop files by their path. Lines move as the code changes: read the code there before relying on them.
- **When**: what makes the window do it.
- **Home**: where the work goes once the new UI exists.
  - **server**: the server does it, once, for every UI. Where a classic window does it today, the server says so when it takes the work over (announced to each window as it connects), and the classic window stops doing it then, as a listed classic fix with its tests.
  - **new UI**: the new UI does it too, from the thread's own settings, which the server sends, never from what its composer shows for another thread or a new task.
  - **drop**: nothing carries it over; the row says why.
- **M**: the milestone, as in `ledger.md` (M1 projects, threads, the composer and a live Native turn; M2 the other harnesses; M3 Settings, welcome and usage; M4 everything else; M5 polish and accessibility). For a server row it is the milestone by which the server must have taken the work over; for a new UI row, the one by which the new UI must do it; for a drop, the milestone of the surface it belonged to.
- **Risk**: **wrong thread** marks work that can act on a thread other than the one it is for, because it reads the window's open thread, project or composer mode instead of the calling thread's, with how that is known (read in code, or shown by a test). **every window** marks work that runs once per open window, so twice with two windows and not at all with none. Nothing in this item fixes either.

Branches that only draw (what the window shows of a notification) are listed too, so every branch is accounted for: their home is the new UI, which shows the same from the server's feed.

**The submit.** Several rows send the work to "the server's submit": the one request the new UI makes for a message, after which the server runs the send sequence that `startTurn` runs in the window today (the checks, the thread, the worktree, the checkpoint, the context, the compaction, the turn's parameters and `turn/start`). It is planned work: no such request exists yet.

## How the work reaches a window today

- The agent relay (Trebell Native and the other relay harnesses) sends every notification to every open window (`src/agent-relay.mjs:1740-1750`). Work a window does on a notification, such as planning verification on `turn/completed`, runs once in each classic window that is open.
- A request of the relay's (an approval, a question, a form, a call of Trebell's tools) goes to one window: the one whose connection the thread's session started on, also for a later turn sent from another window while that session lives (`src/agent-relay.mjs:1396-1413`), or the newest open one once that window has gone (`:935`, `:2972-2986`). A tool call given to a window that then closes fails, since it may have run (`:3078-3085`); approvals, questions and forms wait for the next window (`:3086-3088`). A tool call nobody answers fails after 5 minutes (`:2980`). So a Native tool call goes to whichever UI's connection holds the session: the classic window or the new UI.
- Trebell Native runs its repository, workspace, terminal, process and output tools and every source-control tool but `link_pull_request` in the server (`src/native-tool-executor.mjs:64-90`, `src/agent-relay.mjs:1507-1519`). Only `trebell_browser`, `trebell_computer`, `trebell_source_control/link_pull_request` and `trebell_delegate` reach a window (`src/agent-relay.mjs:1520-1521`), and a form of one of the person's MCP servers (`:1469`).
- Each window has a connection of its own to Codex through the server, and Codex sends a thread's updates to the connections that resumed it. The server answers some Codex requests before any window sees them (`src/gui-server.mjs:1909-1913`): `trebell_repo` calls, from the calling thread's own folder (`:1824-1849`), the approvals the thread's own access level decides (`:1880-1907`), and, in Full access, an app tool call's approval (`:1914-1924`).
- A desktop notification is the window's call to the preload bridge (`App.jsx:1869-1872`, off with the notifications setting, silent unless its sound setting is on). The desktop app shows it unless its window is visible and focused (`desktop/main.mjs:970-984`). It names no thread, and a click only brings the window back.

## 1. Requests from the server: `handleServerRequest` (`App.jsx:3240-3262`)

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-REQ-1 | Adds the question to those waiting, kept with the connection that asked, which its answer goes back on. | App.jsx:3241 | `item/tool/requestUserInput` | new UI: shows it and answers on its own connection | M1 | - |
| WW-REQ-2 | Sends the desktop notification "Trebell Code needs input" (no thread named). | App.jsx:3241 | same | server: its thread feed says the thread waits for the person; the open window shows the notice | M1; the thread's id in the notice M4 | - |
| WW-REQ-3 | Adds an app request (a form, a link to open, an app's approval) with the connection that asked. | App.jsx:3242-3243 | `mcpServer/elicitation/request`: Codex, the ACP harnesses, and Native's MCP servers (`src/agent-relay.mjs:1469`) | new UI | M1: a Native turn whose session the new UI holds waits on it with no card otherwise | - |
| WW-REQ-4 | Sends the desktop notification "App approval required", naming the connector or server and the tool. | App.jsx:3244-3248 | same | server (feed) | M1; thread id M4 | - |
| WW-REQ-5 | Hands a call of Trebell's own tools to `answerToolCall` (section 2) with the window's state: its composer's access level (`permissionMode`), its open thread, its open project and environment, the harness's capabilities, and its own pull request linking and delegation. A call made before `turn-support.js` has loaded waits for it; one that cannot load it is answered as failed with the reason. | App.jsx:3250-3255 | `item/tool/call` | per tool (section 2); the server sends the calling thread's own access level and folder with each call it gives a UI | M1 | wrong thread: every answer reads the window's state, not the calling thread's (read in code) |
| WW-REQ-6 | Accepts a Codex file change at once, with no card, while the composer is in Auto-accept edits. | App.jsx:3257 | `item/fileChange/requestApproval` | server: decides by the thread's own access level, as it already does for bounded edits inside the workspace (`src/gui-server.mjs:1880-1907`, `src/policy-engine.mjs:154-156`). The submit then has to name Codex's access level too: a Codex turn names only its sandbox and approval policy, which are the same for Supervised and Auto-accept edits, so the server records Supervised for both (`harness-turn-options.js:19-21`, `src/agent-relay.mjs:127-129`, `src/gui-server.mjs:4029-4031`) | M2 | wrong thread: the composer's access level, which may be another thread's or a new task's (read in code); `ui/e2e/visual.spec.js:2519` "runtime server requests use the latest permission mode" shows that the composer's pick, not the thread's, decides |
| WW-REQ-7 | The same for Codex's older patch approval, answered approved. | App.jsx:3258 | `applyPatchApproval` | server | M2 | wrong thread (read in code) |
| WW-REQ-8 | Adds the approval card, with the connection that asked. | App.jsx:3260 | a method with `requestApproval` in it, `applyPatchApproval`, `execCommandApproval` | new UI | M1 | - |
| WW-REQ-9 | Sends the desktop notification "Approval required" in the harness's own words (`trebellNotice`, else the reason or the command). | App.jsx:3260 | same | server (feed) | M1; thread id M4 | - |
| WW-REQ-10 | Refuses any other request with -32601. | App.jsx:3261 | any other method | new UI: refuses what it does not answer | M1 | - |

## 2. The agent's calls of Trebell's tools: `answerToolCall` (`turn-support.js:42-107`)

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-TOOL-1 | Answers on the connection that asked: the tool's content as a success, or the error's text as a failure (a failed browser call records its failure as evidence first). | turn-support.js:43-47 | every call below | whoever answers the call (below) | M1 | - |
| WW-TOOL-2 | Refuses the browser tools outside the desktop app ("Agent browser is only available in the desktop app."). | turn-support.js:48-50 | `trebell_browser` with no desktop bridge | new UI; later the desktop app's main process answers it, with the window hidden | M1; main process M4 | - |
| WW-TOOL-3 | Drives the desktop's agent browser through the preload bridge: open, back, forward, reload, snapshot, runtime, click, type, set_viewport. | turn-support.js:51-57, :63-64 | `trebell_browser` | new UI; main process later | M1; M4 | - |
| WW-TOOL-4 | Takes a screenshot of the agent browser and answers the image with its address, title and size. | turn-support.js:58-61 | `trebell_browser/screenshot` | new UI; main process later | M1; M4 | - |
| WW-TOOL-5 | Refuses an unknown browser tool. | turn-support.js:62 | `trebell_browser`, another tool | new UI; main process later | M1; M4 | - |
| WW-TOOL-6 | Records a browser receipt as verification evidence (`thread/verification/evidence/record`) for the call's own thread and turn, after each browser call, done or failed. | turn-support.js:33-37, :60, :63, :65 | every browser call that names its thread and turn | server: records the receipt from the answer as it passes, so no UI has to | M1 | - |
| WW-TOOL-7 | Refuses the computer tools outside the Windows desktop app. | turn-support.js:66-67 | `trebell_computer` | new UI; main process later | M1; M4 | - |
| WW-TOOL-8 | Refuses mouse and keyboard control (every computer tool but the screenshot) unless the window's composer is in Full access ("Desktop mouse and keyboard control requires Full access mode."). | turn-support.js:68-69, App.jsx:3253 | `trebell_computer` other than `screenshot` | new UI: decides by the calling thread's own access level, which the server sends with the call; main process later | M1; M4 | wrong thread: the composer's access level, so a Supervised thread running in the background gets control while the composer shows Full access, and a Full access thread is refused while it shows another mode (read in code) |
| WW-TOOL-9 | Takes a desktop screenshot, in any access level, and answers the image with the display's position and scale. | turn-support.js:70-74 | `trebell_computer/screenshot` | new UI; main process later | M1; M4 | - |
| WW-TOOL-10 | Moves the mouse, clicks, scrolls, types or presses a key. | turn-support.js:75-80, :82 | `trebell_computer`: move, click, scroll, type, key | new UI; main process later | M1; M4 | - |
| WW-TOOL-11 | Refuses an unknown computer tool. | turn-support.js:81 | `trebell_computer`, another tool | new UI; main process later | M1; M4 | - |
| WW-TOOL-12 | Links a pull request: refuses with no thread open, then `linkPullRequestUrl` resolves the address and links it (two `POST /api/source-control/thread-link` requests) to the window's open thread, from the window's open project and environment, and shows the links on the open thread. | turn-support.js:84, :86-88, App.jsx:4970-4976 | `trebell_source_control/link_pull_request` | server: links it to the calling thread, from that thread's own folder, with no window asked | M1 | wrong thread: a call from a thread running in the background links the pull request to whichever thread is open, or fails on New task (read in code) |
| WW-TOOL-13 | Refuses any other source-control tool. | turn-support.js:85 | `trebell_source_control`, another tool | server | M1 | - |
| WW-TOOL-14 | Answers the repository tools `search_symbols` and `file_relations` from `/api/context/symbols` and `/api/context/relations` for the window's open project and environment; refuses with no project open or another tool. | turn-support.js:90-96 | `trebell_repo` | server: the window's branch goes. The server's hook already answers Codex's calls from the calling thread's folder (`src/gui-server.mjs:1824-1849`) and Native answers them in its own loop (`src/native-tool-executor.mjs:70-74`), so no window gets them today | M2 | wrong thread: the window's open project (read in code); not reached today |
| WW-TOOL-15 | Refuses delegation where the harness cannot delegate or take dynamic tools, or another tool. | turn-support.js:97-99 | `trebell_delegate` | server | M1 | - |
| WW-TOOL-16 | Delegates (`delegateTask`, App.jsx:4504, turn-support.js:581-598): refuses with no connection or no thread open, refuses a model the window's catalog does not list, asks `thread/delegate` with the window's open thread as the parent, marks the child as this window's background task (whose end gets this window's notice), lists it, reads its Trebell record (`GET /api/thread-meta`), reads the parent's goal again (shown when the parent is open), and answers what started. | turn-support.js:100-105, :581-598 | `trebell_delegate/delegate` | server: delegates for the calling thread | M1 | wrong thread: the parent is the window's open thread, so a call from a thread running in the background delegates under the open thread, or fails on New task (read in code) |
| WW-TOOL-17 | Answers that no tool is registered for any other namespace. | turn-support.js:106 | another namespace | server | M1 | - |

## 3. Notifications: `handleNotification` (`App.jsx:3274-3689`)

Every notification of the window's connection comes here (`App.jsx:2851`, `:2819`), whichever thread it is about. "Open thread" below means the branch acts only when the notification is about the thread shown (`notificationIsActive`, `App.jsx:2099`).

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-NOTE-1 | Holds a notification about the thread being opened until it shows, then handles it as the open thread's, timed from when it came. | App.jsx:3275-3277, :3953-3957 | any notification of a thread an open is reading | new UI | M1 | - |
| WW-NOTE-2 | Notes for the Stop: a turn's end, and an archived, deleted, closed or idle thread, end the Stops sent for it (`thread-turn-notes.js:33-39`). | App.jsx:3278-3279 | every notification | new UI | M1 | - |
| WW-NOTE-3 | A retry row settles as recovered once its turn goes on: any item of the turn but the person's own message or the reply kept as it ends. | App.jsx:3283, :1659-1664 | `item/*` that names a turn | new UI | M1 | - |
| WW-NOTE-4 | Drops the approval, question or app request the server says was resolved: only the one of that id from that connection. | App.jsx:3284-3290 | `serverRequest/resolved` | new UI | M1 | - |
| WW-NOTE-5 | Reads the model catalog again (`GET /api/models`) and refreshes the composer's models, keeping its model while offered. | App.jsx:3291-3298, :2207-2243 | `agentRuntime/models/updated` of the harness shown, on the live connection | new UI | M2 | - |
| WW-NOTE-6 | Puts the new thread at the top of the list and replaces the open thread's copy. | App.jsx:3299-3303 | `thread/started` | new UI | M1 | - |
| WW-NOTE-7 | Lists a delegated child thread, marks it as this window's background task, reads its Trebell record (`GET /api/thread-meta`), and reads the parent's goal again when the parent is open. | App.jsx:3304-3311 | `thread/delegated` | new UI | M1 | - |
| WW-NOTE-8 | Desktop notification "Delegated task started". | App.jsx:3312 | same | server (feed) | M1; thread id M4 | - |
| WW-NOTE-9 | Thread status in the list and the open thread, the sidebar's running dot (`markThreadTurn`), the thread's activity record (`updateThreadTelemetry`). | App.jsx:3314-3318 | `thread/status/changed` | new UI | M1 | - |
| WW-NOTE-10 | Thread name or preview in the list and the open thread. | App.jsx:3320-3324 | `thread/name/updated`, `thread/preview/updated` | new UI | M1 | - |
| WW-NOTE-11 | Replaces the thread, with its new tools, in the list and the open thread. | App.jsx:3325-3328 | `thread/tools/updated` | new UI | M1 | - |
| WW-NOTE-12 | The thread's project in the list and the open thread. | App.jsx:3329-3335 | `thread/project/updated` (Codex) | new UI | M2 | - |
| WW-NOTE-13 | The open thread's collaboration mode, and its Codex model, effort and tier. | App.jsx:3336-3340 | `thread/settings/updated`, open thread | new UI | M2 | - |
| WW-NOTE-14 | Opens the open thread again after its conversation was rewound. | App.jsx:3341, :4239 | `thread/reverted`, open thread | new UI | M4 | - |
| WW-NOTE-15 | Turn started: its clock, the diffs kept for the thread's earlier turns dropped, the reply kept from its start, a turn that starts again read as running, the activity record, the running dot, an earlier turn's unanswered Stop cleared. | App.jsx:3342-3354 | `turn/started` | new UI | M1 | - |
| WW-NOTE-16 | Sends a Stop pressed before the send's turn existed (`interruptStoppedSend`, App.jsx:4384-4389: `turn/interrupt`; one that fails gives the Stop back, lifts the queue's hold and says so), and ends the waiting send of a turn Codex had queued. | App.jsx:3355-3359 | `turn/started` of a thread with such a send (Codex) | server: a submit stopped before its turn exists is stopped by the server once the harness names the turn | M2 | - |
| WW-NOTE-17 | Turn started on the open thread: the turn order, the live card moves to the turn (the other turns' rows go to their own cards, notices placed), stored steps seeded, the composer running with Stop, the newest message with no turn takes the turn's id. | App.jsx:3360-3395 | `turn/started`, open thread | new UI | M1 | - |
| WW-NOTE-18 | Turn completed: its outcome, duration and error kept for its reply's pill, the activity record and running dot ended, the turn's kept reply and progress ended (its last diff kept as its card's row), the waiting send of a queued turn that never started ended, a retry settled, an unanswered Stop cleared. | App.jsx:3397-3416, :3418-3422 | `turn/completed` | new UI | M1 | - |
| WW-NOTE-19 | Plans verification for the turn (section 4) when it completed (no status, or completed), for every thread this window hears of. | App.jsx:3417, :3263-3271 | `turn/completed` | server: plans once per turn and says so in its feed; announced, so the classic stops planning | M2 | every window: two windows plan twice; with no classic window open nothing plans (read in code) |
| WW-NOTE-20 | Turn completed on the open thread: the live card sealed into the turn's card, its steps settled (done, not run, stopped), a failed Codex turn's error row, the composer stops running. | App.jsx:3423-3438 | `turn/completed`, open thread | new UI | M1 | - |
| WW-NOTE-21 | Reads the thread list again (`loadThreads`, App.jsx:2582-2605), which writes each listed thread's catalog snapshot that changed (WW-WIN-7). | App.jsx:3438, :3443 | `turn/completed` of the open thread or of this window's background task | server: keeps each thread's snapshot as it sees the thread change | M2 | every window (read in code) |
| WW-NOTE-22 | Desktop notification "Trebell Code error" with a failed Codex turn's message, else "Trebell Code finished" naming the open thread, unless an active Codex goal goes on or the turn only answered background work's progress. | App.jsx:3439-3441 | `turn/completed`, open thread | server (feed) | M1; thread id M4 | a thread the person left while it ran, or one another window started, ends with no notice (read in code) |
| WW-NOTE-23 | Desktop notification "Background task finished" for this window's background task (a background send or a run's thread it started, a delegated child it heard of), which then stops being one. | App.jsx:3442-3444 | `turn/completed` of such a thread | server (feed) | M1 (delegated child); M4 (background send and run) | - |
| WW-NOTE-24 | Replaces the open thread's plan rows. | App.jsx:3446 | `turn/plan/updated`, open thread | new UI | M1 | - |
| WW-NOTE-25 | Item started: a reply's start kept; any other item becomes a step (on the live card, or on its own turn's card for work that runs past its turn) and the thread's current activity; a compaction item names the turn the window's compaction wait follows. | App.jsx:3447-3457 | `item/started` | new UI; the compaction wait: server (WW-WIN-17) | M1 | - |
| WW-NOTE-26 | Tool progress: a step's better name, kind or status in place, the activity's title, a running command's whole output so far. | App.jsx:3460-3482 | `item/tool/progress` | new UI | M1 | - |
| WW-NOTE-27 | A steered message the harness had not taken in when Stop came reads not sent and comes back to the composer with its files. | App.jsx:3485 | `item/notSent`, open thread | new UI | M1 | - |
| WW-NOTE-28 | Item completed: streamed output and MCP progress end, a finished reply ends the kept one, the thread's last activity; on the open thread a queued follow-up's message (client id `trebell-queue-`) shows once, the reply reads as it ended, a session handoff's row, a finished thought moves to the conversation, other steps settle. | App.jsx:3486-3527 | `item/completed` | new UI | M1 | - |
| WW-NOTE-29 | Codex's auto review started: the activity and a running row. | App.jsx:3528-3532 | `item/autoApprovalReview/started` | new UI | M2 | - |
| WW-NOTE-30 | Auto review completed: the activity, its row (denied or timed out reads as an error), a denial kept for Allow anyway. | App.jsx:3533-3539, :3541-3543 | `item/autoApprovalReview/completed` | new UI | M2 | - |
| WW-NOTE-31 | Desktop notification "Auto review denied an action" naming the open thread. | App.jsx:3540 | a denial, open thread | server (feed) | M2; thread id M4 | - |
| WW-NOTE-32 | A warning row that additional safety checks run. | App.jsx:3544-3548 | `autoApprovalReview/strictReviewRequired`, open thread | new UI | M2 | - |
| WW-NOTE-33 | Desktop notification "Additional safety review". | App.jsx:3549 | same | server (feed) | M2; thread id M4 | - |
| WW-NOTE-34 | A warning row for an auto review policy warning. | App.jsx:3552-3555 | `guardianWarning`, open thread | new UI | M2 | - |
| WW-NOTE-35 | Desktop notification "Auto review warning". | App.jsx:3556 | same | server (feed) | M2; thread id M4 | - |
| WW-NOTE-36 | A reply's delta: on the reply kept for its turn, whichever thread shows, and on the open thread's live reply; the history's copy of the reply gives way to the live one. | App.jsx:3561-3566 | `item/agentMessage/delta` | new UI | M1 | - |
| WW-NOTE-37 | A Native draft that went another way leaves the screen and the kept reply. | App.jsx:3568 | `item/agentMessage/reset` | new UI | M1 | - |
| WW-NOTE-38 | Command output streams into its step. | App.jsx:3569 | `item/commandExecution/outputDelta`, open thread | new UI | M1 | - |
| WW-NOTE-39 | A thought streams into its row. | App.jsx:3571 | `item/reasoning/summaryTextDelta`, `item/reasoning/textDelta`, open thread | new UI | M1 | - |
| WW-NOTE-40 | A blank line between Codex's summary parts. | App.jsx:3572 | `item/reasoning/summaryPartAdded`, open thread | new UI | M2 | - |
| WW-NOTE-41 | MCP progress: the activity's title, kept for the turn, shown on its step. | App.jsx:3573-3580 | `item/mcpToolCall/progress` | new UI | M1 | - |
| WW-NOTE-42 | One "Workspace diff updated" row per turn, kept for the turn. | App.jsx:3581-3585 | `turn/diff/updated` | new UI | M1 | - |
| WW-NOTE-43 | Token use: in the thread's activity record, which the compaction before a send reads (WW-SEND-7), and in the composer's context meter. | App.jsx:3586-3589 | `thread/tokenUsage/updated` | new UI for the meter; the submit reads the thread's use itself | M1 | - |
| WW-NOTE-44 | The open thread's goal. | App.jsx:3590-3592, :3594 | `thread/goal/updated`, open thread | new UI | M4 | - |
| WW-NOTE-45 | Desktop notification "Goal complete" or "Goal stopped" when an active Codex goal ends. | App.jsx:3593 | same, Codex | server (feed) | M4 | - |
| WW-NOTE-46 | The goal cleared. | App.jsx:3596 | `thread/goal/cleared`, open thread | new UI | M4 | - |
| WW-NOTE-47 | The open thread's continuity. | App.jsx:3597 | `thread/continuity/updated`, open thread | new UI | M4 | - |
| WW-NOTE-48 | An "External interaction completed" row. | App.jsx:3598-3600 | `thread/elicitation/completed`, open thread | new UI | M2 | - |
| WW-NOTE-49 | Lists the open thread's queue in the server again (`loadNativeQueue`, App.jsx:4291-4305: `thread/queue/list`). | App.jsx:3601 | `thread/queue/changed`, open thread | new UI | M1 | - |
| WW-NOTE-50 | Merges the open thread's Git state. | App.jsx:3602-3604 | `thread/sourceControl/updated`, open thread | new UI | M1 | - |
| WW-NOTE-51 | Lists the skills again for the window's open project. | App.jsx:3605, :2756 | `skills/changed` | new UI | M2 | - |
| WW-NOTE-52 | Tells Settings that the Windows sandbox setup ended. | App.jsx:3606-3607 | `windowsSandbox/setupCompleted` | new UI | M3 | - |
| WW-NOTE-53 | Desktop notification "Windows sandbox ready" or "Windows sandbox setup failed". | App.jsx:3608 | same | server (feed) | M3 | - |
| WW-NOTE-54 | Tells Settings of a world-writable warning, with an error row. | App.jsx:3610-3613 | `windows/worldWritableWarning` | new UI | M3 | - |
| WW-NOTE-55 | Desktop notification "Windows sandbox warning". | App.jsx:3613 | same | server (feed) | M3 | - |
| WW-NOTE-56 | Reads the open thread's goal, continuity and linked attachments again (`loadPersistentThreadData`, App.jsx:3819-3841). | App.jsx:3615 | `thread/attachment/updated`, open thread | new UI | M4 | - |
| WW-NOTE-57 | The thread's runtime profile in the list and the open thread, whose profiles are listed again. | App.jsx:3616-3623 | `thread/runtimeInstance/updated` | new UI | M2 | - |
| WW-NOTE-58 | Provider metadata on the thread; a compaction it reports updates the activity, ends the window's wait for it and its row; the open thread's composer menus (commands, skills, agents). | App.jsx:3624-3644 | `thread/providerMetadata/updated` | new UI; the compaction wait: server (WW-WIN-17) | M2 | - |
| WW-NOTE-59 | Compacted: ends the window's wait for it, the activity, and on the open thread the compaction's row (its item's, Compact's, or a new one). | App.jsx:3645-3661 | `thread/compacted` | new UI; the wait: server | M1 | - |
| WW-NOTE-60 | A notice the server words for a thread (`trebellThreadNotice`): an error row on the open thread, else kept (the newest 50) until that thread shows. | App.jsx:3664, :181, :1298 | a notification no branch above took, carrying `trebellThreadNotice` | new UI | M1 | - |
| WW-NOTE-61 | A retry the harness runs itself: one retry row per turn, and the activity. | App.jsx:3669-3676 | `error` with `willRetry` | new UI | M1 | - |
| WW-NOTE-62 | An error: the turn's retry settles as stopped, the compaction's wait ends when the error is the compaction's, the thread's last error; on the open thread an error row (a Codex turn's own row), and the composer stops running. | App.jsx:3665-3668, :3677, :3680-3688 | `error` | new UI; the compaction wait: server | M1 | - |
| WW-NOTE-63 | A usage limit holds the thread's local follow-up queue and saves the hold (`holdQueue`, App.jsx:1379-1383: `POST /api/thread-meta` `trebellQueueHeld`). | App.jsx:3678-3679 | `error` with `usageLimit`, or Codex's usage limit kind | server: its queue holds itself | M2 | every window (read in code) |
| WW-NOTE-64 | Desktop notification "Trebell Code error". | App.jsx:3687 | `error`, open thread, not a Codex turn's (which notifies as its turn ends) | server (feed) | M1; thread id M4 | - |
| WW-NOTE-65 | Does nothing with any other notification. | App.jsx:3274-3689 | any other method | new UI | M1 | - |

## 4. Verification after a turn (`planCompletedTurnEvidence`, `App.jsx:3263-3271`, `turn-support.js:111-153`)

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-VER-1 | Asks the server for the turn's plan (`POST /api/verification/plan-turn`), up to three more times 100, 200 and 300 ms apart while the turn's checkpoint is not linked yet. Each ask makes the server plan, run the automatic checks and write a verification record (`src/gui-server.mjs:3475-3512`). | turn-verification.js:8-19, turn-support.js:121 | WW-NOTE-19 | server | M2 | every window: two windows make two records and run the checks twice (read in code) |
| WW-VER-2 | On the open thread: the plan's row, a notice of the turn after its steps (`verificationPlanEvent`, turn-verification.js:26-44); a check turn whose check was not allowed turns to a warning; the plan rows of the chain's earlier turns settle, live and on their cards (`settledPlanRows`, turn-verification.js:49-57). | turn-support.js:124-132 | a plan came | new UI: shows the server's plan from its feed | M4 | - |
| WW-VER-3 | Reads the thread's continuity again when a record was made (`thread/continuity/get`), shown on the open thread. | turn-support.js:133-136 | same | new UI | M4 | - |
| WW-VER-4 | Starts one automatic repair turn for a failed record (`thread/verification/repair`), or one check turn per step of a chain (`thread/verification/continue`), for command, test and behavioural steps only (`auto-verification-continuation.js:1-32`); each asked once by this window, which keeps the last 500 keys and forgets one whose ask failed. | turn-support.js:137-142 | the plan asks for a repair or a check | server | M2 | every window: each window keeps its own keys, so two windows can each ask (read in code) |
| WW-VER-5 | On the open thread the started turn runs at once, with its row ("Automatic same-thread repair turn", "Automatic check" and what it checks). | turn-support.js:111-114, :143-145 | a repair or check started | new UI | M4 | - |
| WW-VER-6 | A repair or check that did not start says so on the turn's card. | turn-support.js:146-148 | its ask failed | new UI: the feed says why | M4 | - |
| WW-VER-7 | A plan that could not be made, also for want of `turn-support.js`, says so on the open thread's turn card. | App.jsx:3265-3267, :3270, turn-support.js:150-152 | the plan failed | new UI | M4 | - |

## 5. A new thread: `createThreadFor` (`App.jsx:4264-4288`)

It runs for a send with no thread open (`startTurn`), a background send and each thread of a multi-model run (`turn-support.js:540`).

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-NEW-1 | Takes the sandbox and approval policy of the composer's access level (`permissionPreset`, src/thread-start-params.mjs:24, through `threadStartParams`). | App.jsx:4258 (src/thread-start-params.mjs:39) | a new thread | server (submit), from the access level the UI sends with the message | M1 | - |
| WW-NEW-2 | Picks the specialised tool groups the task's words ask for (`specializedToolSelection`) among those the window can offer (`specializedToolAvailability`, App.jsx:4250-4259): the browser and computer tools by the window's own desktop bridge, source control unless projectless, delegation and processes by the harness's capabilities. | App.jsx:4266 | same | server (submit); the UI says whether the desktop tools are there | M1 | the creating window's desktop decides: a thread started in a browser tab never gets the browser or computer tools, even when the desktop app later answers its calls (read in code) |
| WW-NEW-3 | Loads Trebell's tool catalog and turns the selection into the thread's dynamic tool namespaces. | App.jsx:4267-4268 | same | server (submit) | M1 | - |
| WW-NEW-4 | Writes the developer text every thread starts with (`trebellDeveloperInstructions`, Native's shared with the benchmark runner; the other harnesses keep the web research sentence). | App.jsx:4269-4271 | same | server (submit) | M1 (Native); M2 (others) | - |
| WW-NEW-5 | Codex project identity: finds the Trebell project of the folder (the open project, else `GET /api/projects`), then the harness's own project (`project/list`) or makes one (`project/create`, `codex-projects.js:20-39`); a failure says "Could not sync runtime project identity". Only for a harness that owns projects (Codex), not mocked, not projectless, not in a remote environment. | App.jsx:4272-4283 | same | server (submit) | M2 | - |
| WW-NEW-6 | Starts the thread (`thread/start`): model, Native's provider, folder, projectless, the relay harness's agent and access level (`harnessThreadOptions`, src/thread-start-params.mjs:16), the project's id, approval policy, sandbox, not ephemeral, source `trebell-code`, dynamic tools, developer text, all built by `threadStartParams` (src/thread-start-params.mjs:39; recorded in `tests/goldens/thread-start/`). | App.jsx:4258 | same | server (submit) | M1 | - |
| WW-NEW-7 | Takes the new thread's agent and its harness's commands, skills and agents for the composer's menus (every harness but Codex). | App.jsx:4285 | same | new UI | M1 | - |
| WW-NEW-8 | Writes the thread's Trebell record (`persistThreadWorkspaceContext`, App.jsx:3726-3752): reads the folder's Git branch (`GET /api/git/info`), then `POST /api/thread-meta` with the folder, environment, branch, projectless, section Active, not archived and the thread's catalog snapshot (runtime, provider, runtime profile); a failure says "Could not save thread workspace context". | App.jsx:4286 | the harness answered a thread | server (submit) | M1 | - |
| WW-NEW-9 | Answers the thread. | App.jsx:4287 | same | server (submit) | M1 | - |

## 6. A send: `startTurn` (`App.jsx:4399-4496`)

Its callers: the composer's send (`App.jsx:4654`), the follow-up queue (`App.jsx:3216`), a follow-up's Send now (`turn-support.js:742`), a project's recipe (`turn-support.js:277`), a Codex goal command (`turn-support.js:231`, `:243`) and the Goal panel's Resume (`App.jsx:4557`). None passes a thread or a folder of its own: a send goes to the open thread, or makes one.

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-SEND-1 | Notes the view the send was made from (the composer's hold, the open count), so a new thread shows only while that view still shows. | App.jsx:4400-4404 | every send | new UI | M1 | - |
| WW-SEND-2 | Refuses while a harness switch runs, or a model the harness does not list (`assertTurnModel`, App.jsx:4366-4369). | App.jsx:4405 | every send | server (submit) refuses; the new UI keeps the draft and says why | M1 | - |
| WW-SEND-3 | Waits for the open project's clone (`waitForActiveClone`, App.jsx:2412-2422: every 400 ms; a failed or cancelled clone refuses the send). | App.jsx:4406 | a send in a project whose clone runs | server (submit) | M1 | - |
| WW-SEND-4 | Checks the files (`validateAttachmentPaths`, App.jsx:4847-4855: `POST /api/attachments/validate` in the open thread's environment, else the active one), extracting a document's text unless the send just did. | App.jsx:4407 | a send with files | server (submit) | M1 | - |
| WW-SEND-5 | Refuses with no connection. The thread is the open one; the folder is the window's project path, which opening the thread set to the thread's folder (App.jsx:4126). | App.jsx:4408 | every send | new UI names the thread; the submit uses the thread's own folder | M1 | - |
| WW-SEND-6 | The person's message (a client id) shows in the conversation, below the compaction while one runs first. | App.jsx:4409-4415 | every send but a goal resumed | new UI | M1 | - |
| WW-SEND-7 | Compacts first when the setting is on and the thread's last known use is at its threshold (70 to 95 percent, 85 unless set): `maybeAutoCompactBeforeTurn` (App.jsx:4339-4345) and `compactBeforeTurn` (turn-support.js:502-522) ask `thread/compact/start` (`requestThreadCompaction`, turn-support.js:842-855) and wait up to 45 s (10 minutes for Grok and Muse Code); the turn's row says how it went. Meanwhile the composer's message waits in the thread's local queue held by this window (WW-QUEUE-20), or shows in the conversation. | App.jsx:4416 | a send with automatic compaction on | server (submit) | M1 | - |
| WW-SEND-8 | A new thread: loads the tool catalog first; in New worktree mode makes the send's worktree (`prepareWorktree`, turn-support.js:383-436: `GET /api/git/info`, `POST /api/git/action` worktree-create with a Cancel, opens it as a project (WW-WIN-10), opens its setup terminal and watches the setup every 700 ms for up to 30 minutes); creates the thread (section 5); lists it; shows it while the send's view still shows. | App.jsx:4421-4427 | a send with no thread open | server (submit): the worktree M4, the thread M1 | M1; M4 | - |
| WW-SEND-9 | On the open thread: the live card leaves the last turn for this send's notices, the composer runs, notices kept for the thread show. | App.jsx:4428-4432 | the send's thread shows | new UI | M1 | - |
| WW-SEND-10 | Registers the send as on its way, so a Stop before its turn exists stops it. | App.jsx:4433-4436 | every send | server: a submit can be stopped before its turn exists | M1 | - |
| WW-SEND-11 | Asks for the repository context packet while the checkpoint is made (`prepareTurnContext`, App.jsx:4355-4361, turn-support.js:452-486): `POST /api/context/packet` with the task (the last task's words when the message only continues it) and the window's environment; saves what was sent, or that it was skipped, in the thread's record (`trebellContext`, `trebellContextPressure`, or on failure `trebellContextError`, App.jsx:4347-4352); a row says what it added. | App.jsx:4437-4439 | a send in a project | server (submit) | M1 | - |
| WW-SEND-12 | Makes a file checkpoint (`POST /api/checkpoints`); a failure adds a row that file restore is unavailable for the turn. | App.jsx:4440-4445 | a send in a project | server (submit) | M1 | - |
| WW-SEND-13 | Sets the goal the send carries (`thread/goal/set`); a Codex goal stays paused until its first turn has started, and that turn carries the goal's guidance (`goal-context.js`). | App.jsx:4446-4457 | a recipe's or a Codex goal's send | server (submit) | M4 | - |
| WW-SEND-14 | The sandbox and approval policy (the folder writable) of the send's own access level (a recipe's) or the composer's. | App.jsx:4458-4459 | every send | server (submit), from the access level sent with the message | M1 | - |
| WW-SEND-15 | The effort and speed set for the model in Settings, Codex's effort and tier for the thread (`codexChoicesFor`, App.jsx:2661-2664), and the collaboration mode picked (`selectedCollaborationMode`, App.jsx:2657-2659). | App.jsx:4460-4462 | every send | server (submit) | M1 (Native effort and speed); M2 (Codex, collaboration modes) | - |
| WW-SEND-16 | Waits for the context packet and builds the turn's extra context: the repository context, a goal's guidance, a recipe's. | App.jsx:4463-4464 | every send | server (submit) | M1 | - |
| WW-SEND-17 | The tool groups the message's words ask for (`dynamicToolNamespacesForTask`, App.jsx:4260-4263; Native's dynamic tool expansion). | App.jsx:4465 | every send | server (submit) | M1 | the window's desktop decides the browser and computer groups (read in code) |
| WW-SEND-18 | Ends here when Stop was pressed meanwhile. | App.jsx:4466 | Stop pressed | server | M1 | - |
| WW-SEND-19 | Starts the turn (`turn/start`): model, Native's provider, effort and speed, folder, the relay harness's agent and model label, Codex's effort and tier, the access level and model options (`harnessTurnOptions`, src/turn-start-params.mjs:22), the collaboration mode, approval and sandbox policies (`turnSandboxPolicy`, :34), the input (`inputsFor`, App.jsx:4265, which calls `turnInput`, src/turn-start-params.mjs:94: Codex's files named in its text), tool groups (`turnToolNamespaces`, :41), a recipe's tool allowlist, the extra context, all built by `turnStartParams` (src/turn-start-params.mjs:120; recorded in `tests/goldens/turn-start/`); then the composer's turn and the running dot. | App.jsx:4439 | every send | server (submit) | M1 (Native); M2 (others) | - |
| WW-SEND-20 | Lifts a hold a Stop put on the thread's local queue and saves that (`holdQueue`, `trebellQueueHeld`). | App.jsx:4468-4469 | the thread's queue was held | server: its queue | M2 | - |
| WW-SEND-21 | Shows a new Codex thread under its first message until Codex names it. | App.jsx:4470-4472 | the first send of a Codex thread | server: the submit sends the thread's preview (`thread/preview/updated`), as the relay does | M2 | - |
| WW-SEND-22 | A turn Codex queued keeps its send until it starts; any other answer ends the send, and sends a Stop pressed meanwhile to the turn (`interruptStoppedSend`). | App.jsx:4473-4477 | the turn's answer | server | M2 | - |
| WW-SEND-23 | Makes a Codex goal active once its first turn has started, paused again when Stop came (`activateCodexGoal`, App.jsx:4371-4380). | App.jsx:4478 | a Codex goal's first turn | server (submit) | M4 | - |
| WW-SEND-24 | Keeps the model and the access level the window sent the turn with, for its reply's heading. | App.jsx:4479 | the turn has an id | new UI: reads them from the turn | M1 | - |
| WW-SEND-25 | The message takes its turn and checkpoint, and the checkpoint is linked to the turn (`POST /api/checkpoints/link`; a failure adds a row that restore may be unavailable); the files and context sent leave the composer. | App.jsx:4480-4482 | the turn has an id | server (submit) for the link; new UI for the composer | M1 | - |
| WW-SEND-26 | A send that fails: the waiting send ends, the error is marked (stopped by Stop, goal set, its thread's id), the message leaves the conversation, the composer stops running, and the caller is told, which gives the draft back and says why. | App.jsx:4483-4495 | a failure anywhere above | new UI (the draft and the note); server (why) | M1 | - |

## 7. Trebell's own follow-up queue

A thread's follow-ups wait either in the harness's own queue, which the server keeps and starts (`thread/queue/*`; the relay starts the next one itself, `src/agent-relay.mjs:1752-1758`), or, where the harness has none, in a queue the window keeps in the thread's Trebell record (`trebellQueue`) and starts itself. Native and a projectless thread use the harness's queue (`shouldUseRuntimeNativeQueue`, `native-queue.js:21-24`); Codex threads in a project and the other relay harnesses use the window's.

### 7.1 The follow-up queue effect (`App.jsx:3179-3233`)

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-QUEUE-1 | Does nothing while the harness's own queue holds the open thread's follow-ups. | App.jsx:3189 | the queue in use is the harness's | server: one queue, the server's, for every harness, which takes over the follow-ups saved by classic windows | M2 | - |
| WW-QUEUE-2 | A message another window holds for its automatic compaction (`heldElsewhere`, `persistent-queue.js:22-24`): reads the thread's record again (`GET /api/thread-meta`) and waits until that hold ends (until its end, at most 120 s, plus 100 ms; 30 s after a failed read); then the message reads as left to retry (`hydratePersistedQueue`, `persistent-queue.js:28-32`), or leaves the queue shown when it has gone; writes nothing; nothing else of the queue starts meanwhile. | App.jsx:3190-3202 | the open thread's queue holds such a message | server | M2 | - |
| WW-QUEUE-3 | Starts nothing while a turn runs, the queue is empty, a follow-up is being edited, or a Stop or a usage limit holds the thread's queue. | App.jsx:3203 | every change of those | server | M2 | - |
| WW-QUEUE-4 | Starts nothing while the first follow-up failed to start before (it waits for the person) or one is on its way in this window. | App.jsx:3204 | same | server | M2 | - |
| WW-QUEUE-5 | A first follow-up marked on its way that this window is not sending (a reload or another window left it) is marked to retry and saved, never started a second time by itself. | App.jsx:3205-3208 | same | server | M2 | - |
| WW-QUEUE-6 | Marks the first follow-up on its way in this window and ends the composer's note about it. | App.jsx:3209-3211 | it can start | server | M2 | - |
| WW-QUEUE-7 | Saves its dispatch mark in the thread's queue (`persistLocalQueue`, App.jsx:3701-3709: `POST /api/thread-meta` `trebellQueue`, at most 100 follow-ups, none of the harness's, `persistent-queue.js:3-15`). | App.jsx:3212-3215 | same | server | M2 | - |
| WW-QUEUE-8 | Starts it as a send (section 6) with its text, files, context and model (else the composer's); everything else (access level, effort, mode, agent) from the composer as it is when it starts. | App.jsx:3216 | same | server | M2 | wrong thread: the follow-up runs in the composer's access level and choices at the moment it starts, which may have been picked for something else since; a queued follow-up keeps no access level (`persistent-queue.js:4-14`) (read in code) |
| WW-QUEUE-9 | Its turn exists: it leaves the thread's queue as the queue is then (`queueNow`, App.jsx:3712), so a follow-up queued meanwhile stays, and the queue is saved. | App.jsx:3217-3219 | the send went | server | M2 | - |
| WW-QUEUE-10 | Stop ended it before its turn existed: the queue stays as it is, held, and only its dispatch mark goes (`clearQueuedDispatch`, App.jsx:3718-3722, saved). | App.jsx:3220-3223 | Stop | server | M2 | - |
| WW-QUEUE-11 | A file of it is gone: the files leave it, it waits for the person, and the composer says so (`dropGoneAttachments`, App.jsx:4841-4846, `dropGoneFiles`, turn-support.js:880-887, saved). | App.jsx:3224-3225 | the file check refused it | server; the note: new UI | M2 | - |
| WW-QUEUE-12 | Any other failure: marked to retry and saved (or shown, when saving fails); the composer says "Queued follow-up not sent:" and why, unless the worktree's card says it. | App.jsx:3226-3230 | the send failed | server; the note: new UI | M2 | - |
| WW-QUEUE-13 | It is no longer on its way in this window. | App.jsx:3231-3232 | the send ended | server | M2 | - |

### 7.2 The rest of the follow-up queues

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-QUEUE-14 | A queued follow-up's edit ends once saved or ended by Escape, or once its follow-up leaves the queue; the draft set aside comes back. | App.jsx:3169-3178 | the edit ends | new UI | M1 | - |
| WW-QUEUE-15 | The composer's note about a follow-up ends once that follow-up leaves the queue. | App.jsx:3234-3236 | the queue changes | new UI | M1 | - |
| WW-QUEUE-16 | Picks the queue in use again when the harness, its queue capability or projectless changes. | App.jsx:3237 | those change | server: one queue | M2 | - |
| WW-QUEUE-17 | A follow-up of the window's queue added, edited, removed or moved: the thread's queue saved in its record. | App.jsx:4593-4597, :4609, :4613-4614, :4723, :4730 | the person's own actions | server | M2 | - |
| WW-QUEUE-18 | Send now of a follow-up of the window's queue: steered into the running turn (its dispatch mark saved, `turn/steer` naming the composer's access level), or started as a send; a failure marks it to retry or takes its gone files off. | turn-support.js:715-750 | Send now, the keyboard's steer | server | M2 | wrong thread: the steer and the send take the composer's access level at the press (read in code, turn-support.js:733, :742) |
| WW-QUEUE-19 | Send now of a follow-up of the harness's queue: `thread/queue/delete` then `turn/steer`, put back (`thread/queue/add`) when the steer fails, or `thread/queue/start`. | turn-support.js:685-714 | Send now | new UI: asks the server's queue | M1 | - |
| WW-QUEUE-20 | The compaction before a send holds the composer's message in the thread's local queue under this window's key (`heldBy`, App.jsx:285-291) until 120 s from now, renews the hold every 30 s, and takes the message out before the send goes on. | turn-support.js:508-521, App.jsx:4344 | WW-SEND-7 with the window's queue in use | server | M2 | - |
| WW-QUEUE-21 | Stop holds the thread's local queue and saves the hold; a Stop that fails lifts it. | App.jsx:4766, :4783, :1379-1383 | Stop | server | M2 | - |
| WW-QUEUE-22 | Opening a thread reads its local queue from its record, marks a follow-up a gone window left on its way to retry and saves that, and applies a saved hold. | App.jsx:4059, :4065, :4078 | a thread opens | server | M2 | - |
| WW-QUEUE-23 | The harness's queue: listed when a thread opens and when it changes (`loadNativeQueue`, App.jsx:4291-4305); a follow-up added or edited there (`saveNativeQueuedFollowup`, App.jsx:4306-4327), removed or moved (App.jsx:4722, :4729). | App.jsx:4179, :4291-4327, :4722, :4729 | opening a thread, the person's actions | new UI | M1 | - |

## 8. Timers and intervals

Every `setTimeout`, `setInterval`, `requestAnimationFrame` and `requestIdleCallback` of the window, and the polls built on them (`focus-poll.js`, `visibility-poll.js`). Rows marked drawing only change what is shown.

### 8.1 In `App.jsx`

| id | what runs | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-TIME-1 | After the first paint, at idle (at most 2 s), loads the tool catalog, the ask dialog, `turn-support.js`, `thread-actions.js` and `idle-parts.js`. | App.jsx:188 | once per page | drop: how the classic keeps its first bundle within its budget (B11); the new UI loads its own way | M1 | - |
| WW-TIME-2 | Focuses the heading of the page a palette command opened, or the composer, each frame for up to 4 s (drawing). | App.jsx:231-241 | a palette command | new UI | M5 | - |
| WW-TIME-3 | Focuses the terminal drawer's command line once it shows, each frame for up to 4 s (drawing). | App.jsx:249-258 | the palette or the Focus terminal shortcut opens the terminal | new UI | M4 | - |
| WW-TIME-4 | Focuses a new task's composer once it takes typing, each frame for up to 4 s (drawing). | App.jsx:263-274 | New task | new UI | M5 | - |
| WW-TIME-5 | Places Cite's Reload above a selection in a reply, the next frame (drawing). | App.jsx:318 | a selection while the Cite code could not load | new UI | M4 | - |
| WW-TIME-6 | Takes a conversation row off the page 120 ms after it leaves the view (drawing). | App.jsx:643 | scrolling | drop: the classic's way of drawing long threads | M1 | - |
| WW-TIME-7 | The Undo toast's countdown, every 250 ms (drawing). | App.jsx:754 | an Undo is offered | new UI | M1 | - |
| WW-TIME-8 | After 5 s of a send unanswered, the composer says whom it waits for (drawing). | App.jsx:841 | a send on its way | new UI | M1 | - |
| WW-TIME-9 | Composer sizes, the next frame after it resizes (drawing). | App.jsx:888 | the composer resizes | drop: layout detail | M1 | - |
| WW-TIME-10 | Searches files for the @ word at the caret after a pause (reads). | App.jsx:958 | typing an @ word | new UI | M1 | - |
| WW-TIME-11 | Focuses the composer the next frame after a slash command is picked (drawing). | App.jsx:1008 | a slash command picked | new UI | M1 | - |
| WW-TIME-12 | Focuses a model option the next frame (drawing). | App.jsx:1154 | arrow keys in the model picker | new UI | M5 | - |
| WW-TIME-13 | Streamed reply text drawn once per frame (drawing). | App.jsx:1331-1335 | reply deltas | drop: the new UI streams its own way | M1 | - |
| WW-TIME-14 | Command and thought output drawn once per frame (drawing). | App.jsx:1337-1344 | output deltas | drop: same | M1 | - |
| WW-TIME-15 | Workspace diff rows applied 120 ms after the last update (drawing). | App.jsx:1346-1362 | `turn/diff/updated` | drop: same | M1 | - |
| WW-TIME-16 | Layout after a window resize, the next frame (drawing). | App.jsx:1799 | a resize | drop: layout detail | M5 | - |
| WW-TIME-17 | Keeps the view's first message in place as an older page lands, for up to 12 frames (drawing). | App.jsx:1956, :1966 | an older page of history | new UI | M1 | - |
| WW-TIME-18 | Focuses the find bar the next frame (drawing). | App.jsx:1996 | Ctrl+F | new UI | M4 | - |
| WW-TIME-19 | Ends the theme switch's transition class two frames later (drawing). | App.jsx:2038 | a theme change | new UI | M5 | - |
| WW-TIME-20 | The opening cover once an open takes longer than 200 ms (drawing). | App.jsx:2052 | a thread opens | new UI | M1 | - |
| WW-TIME-21 | A send's wait for the open project's clone, every 400 ms (`GET /api/clone-jobs`). | App.jsx:2418 | WW-SEND-3 | server (submit) | M1 | - |
| WW-TIME-22 | The open project's clone progress every 750 ms while it runs and the page shows (`GET /api/clone-jobs`, then `GET /api/git/info` once it is done). | App.jsx:2423-2428 | a clone runs | new UI | M1 | - |
| WW-TIME-23 | Connects again: 500 ms after a failure, backing off to 5 s once connected before, for 120 attempts. | App.jsx:2838-2842 | the connection fails or drops | new UI: its own connection | M1 | - |
| WW-TIME-24 | The open project's Git state every 3.5 s with focus (15 s in a remote environment), every 30 s without, at once when focus or the page comes back, never while hidden (`GET /api/git/info`; paced by `focus-poll.js`). | App.jsx:2915-2931 | the chat with a project | new UI | M1 | - |
| WW-TIME-25 | Stats and runtime every 5 s and on showing again (`GET /api/stats`, `GET /api/runtime`). | App.jsx:2932-2947 | Settings or the Runtime tab shows | new UI | M3 | - |
| WW-TIME-26 | Wakes snoozed threads at the earliest wake time: each Snoozed thread of the window's list whose time has come moves to Active (`moveThread`, `thread-actions.js:46-54`: `thread/section/move`, its section saved, the list read again) and its wake time is cleared (`POST /api/thread-meta` `snoozedUntil`); a failure says so. | App.jsx:2951-2972 | a listed Snoozed thread has a wake time, connected | server: wakes each thread at its time, whatever the harness, and says so; announced | M2 | every window; only threads of the window's harness and list (read in code) |
| WW-TIME-27 | Auto-settle every 30 s: asks which threads' pull requests ended (`GET /api/source-control/settlements`), moves each listed, idle, not archived one to Settled (`moveThread`) and saves that it did (`autoSettlePending`, `autoSettleAppliedSignature`, `autoSettledAt`); a new failure says so once. | App.jsx:2973-2998 | the setting on, a listed thread that may settle has linked pull requests (`auto-settle.js:7-15`), connected | server: announced | M2 | every window; only threads of the window's harness and list (read in code) |
| WW-TIME-28 | Branch review state of every thread every 30 s and on showing again (`GET /api/source-control/branch-reviews`), merged into the window's copy of the records; writes nothing. | App.jsx:2999-3034 | the chat, a new task or the Source tab shows | new UI | M1 | - |
| WW-TIME-29 | Hides an action's error after 6 s (drawing). | App.jsx:3049 | an action failed | new UI | M1 | - |
| WW-TIME-30 | Splits or opens a terminal on the next task after its shortcut (drawing). | App.jsx:3126-3128 | the terminal shortcuts | new UI | M4 | - |
| WW-TIME-31 | Opens the sidebar's search on the next task after its shortcut (drawing). | App.jsx:3144 | the project search shortcut | new UI | M4 | - |
| WW-TIME-32 | The local queue's wait for another window's hold to end. | App.jsx:3196 | WW-QUEUE-2 | server | M2 | - |
| WW-TIME-33 | The local queue's read again 30 s after a failed read. | App.jsx:3199 | WW-QUEUE-2 | server | M2 | - |
| WW-TIME-34 | Ends the Undo offer after 5 s (drawing). | App.jsx:3757-3761 | an Undo is offered | new UI | M1 | - |
| WW-TIME-35 | Focuses the composer at a caret, waiting up to 30 frames for a composer still held (drawing). | App.jsx:4799-4806 | Edit from here | new UI | M4 | - |
| WW-TIME-36 | Ends a browser file picker closed with no file, 250 ms after the window gets focus back. | App.jsx:4892 | the file picker in a browser tab | new UI | M1 | - |
| WW-TIME-37 | Tells the terminal to refresh after a project action starts (drawing). | App.jsx:5043 | a project action runs | new UI | M4 | - |
| WW-TIME-38 | Focuses the right panel's tab the next frame when it opens as a drawer (drawing). | App.jsx:5192 | the right panel opens narrow | new UI | M5 | - |
| WW-TIME-39 | Focuses the composer after a suggested prompt fills it (drawing). | App.jsx:5448 | a suggestion picked | new UI | M3 | - |
| WW-TIME-40 | Focuses the page after the project crumb opens Projects (drawing). | App.jsx:5538 | the crumb pressed | new UI | M5 | - |
| WW-TIME-41 | Tells the terminal to refresh after the worktree card's Open terminal (drawing). | App.jsx:5583 | Open terminal | new UI | M4 | - |
| WW-TIME-42 | Tells the terminal to refresh after Settings opens a harness's sign-in terminal (drawing). | App.jsx:5632 | a sign-in terminal | new UI | M3 | - |

### 8.2 In the helpers

| id | what runs | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-TIME-43 | A goal command waits for the stopped turn's end: 10 s, or 60 s for a compaction of the thread's own. | turn-support.js:208-212 | a Codex /goal that stops a turn | server | M4 | - |
| WW-TIME-44 | Watches a worktree's setup every 700 ms for up to 30 minutes; three failed reads in a row end the wait. | turn-support.js:345-360 (`wait`, turn-verification.js:6) | a send's or a background send's worktree with a setup script | server (submit) | M4 | - |
| WW-TIME-45 | Tells the terminal to refresh as the worktree's setup terminal opens (drawing). | turn-support.js:410 | same | new UI | M4 | - |
| WW-TIME-46 | Renews this window's hold on the message waiting for a compaction, every 30 s. | turn-support.js:512 | WW-QUEUE-20 | server | M2 | - |
| WW-TIME-47 | A background send that may have started looks for its thread up to three times, 250 ms apart. | turn-support.js:564-572 | a background send's start failed with no answer | server (submit) | M4 | - |
| WW-TIME-48 | Stops waiting for a compaction after 45 s (10 minutes for Grok and Muse Code): its row says the end is not known. | turn-support.js:850 | Compact, /compact, WW-SEND-7 | server | M1 | - |
| WW-TIME-49 | Asks again for a verification plan, 100, 200, 300 ms apart. | turn-verification.js:6, :16 | WW-VER-1 | server | M2 | - |
| WW-TIME-50 | Gives up connecting after 12 s. | rpc.js:32 | a connection opens | new UI | M1 | - |
| WW-TIME-51 | Times a request out after 60 s, or 10 minutes for one that may start the harness first (`rpc.js:5-6`). | rpc.js:74 | every request | new UI | M1 | - |
| WW-TIME-52 | Paces the Git poll by the window's focus (WW-TIME-24). | focus-poll.js:4-30 (its timers :15, :17) | same | new UI | M1 | - |
| WW-TIME-53 | Paces the clone, background process and Projects polls; never while hidden. | visibility-poll.js:1-24 (its interval :13) | WW-TIME-22, -60, -70 | new UI | M1 | - |
| WW-TIME-54 | Flushes on the next task when no frame scheduler is given (the window gives one) (drawing). | text-frame-buffer.js:2, :33 | streamed text | drop: the new UI streams its own way | M1 | - |
| WW-TIME-55 | Waits a frame after a page lands to place a find hit (drawing). | thread-history-paging.js:108 | find | new UI | M4 | - |
| WW-TIME-56 | Scrolls a find hit into view two frames after it is picked (drawing). | thread-history-paging.js:142 | find | new UI | M4 | - |
| WW-TIME-57 | Searches the open thread (`thread/searchOccurrences`) 160 ms after the find words change. | thread-history-paging.js:181 | find | new UI | M4 | - |
| WW-TIME-58 | Searches thread messages for the sidebar after a pause. | thread-message-search.js:129 | the sidebar's search | new UI | M1 | - |
| WW-TIME-59 | Lets dictation go when the browser has not started listening within 8 s, and says so. | dictation.js:29 | the microphone pressed | new UI | M4 | - |

### 8.3 In the components

| id | what runs | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-TIME-60 | The thread's background processes every 4 s while shown (`thread/backgroundTerminals/list`). | AgentBackgroundTerminals.jsx:22-29 | the Runtime tab | new UI | M4 | - |
| WW-TIME-61 | Copy code's "Copied" for 1.5 s, kept through a redraw (drawing). | ChatMarkdown.jsx:40, :53 | Copy code | new UI | M1 | - |
| WW-TIME-62 | Searches messages after a pause as the palette's words change. | CommandPalette.jsx:108 | the palette | new UI | M4 | - |
| WW-TIME-63 | Reloads the page 120 ms after the active environment changes. | EnvironmentsPage.jsx:111, :126 | Environments | new UI | M4 | - |
| WW-TIME-64 | Scrolls to a history message the next frame (drawing). | HarnessToolsPage.jsx:169 | Codex's Tools page | new UI | M3 | - |
| WW-TIME-65 | Reads Codex's apps, rate limits or account again 100 ms after Codex says they changed. | HarnessToolsPage.jsx:303 | Codex's Tools page | new UI | M3 | - |
| WW-TIME-66 | Loads the Markdown renderer at idle after the first paint. | LazyChatMarkdown.jsx:8 | once per page | drop: the B11 budget's detail | M1 | - |
| WW-TIME-67 | The browser recording's seconds every 500 ms (drawing). | PreviewPage.jsx:131 | a recording runs | new UI | M4 | - |
| WW-TIME-68 | Gives the preview frame the pointer back 500 ms after the last click of a press in the profile list. | PreviewPage.jsx:226 | the profile list closes | new UI | M4 | - |
| WW-TIME-69 | Stopping a recording: gives up after 3 s, waits 50 ms for the last chunk, stops the recorder 60 ms after asking for its data. | PreviewPage.jsx:268, :270, :273 | Stop recording | new UI | M4 | - |
| WW-TIME-70 | A clone's progress every 750 ms while shown. | ProjectsPage.jsx:234 | Projects, a clone runs | new UI | M1 | - |
| WW-TIME-71 | Undo of a project's removal waits at most 4 s for its saves. | ProjectsPage.jsx:439 | Undo | new UI | M1 | - |
| WW-TIME-72 | Focuses into and out of the pull request feedback composer on the next task (drawing). | PullRequestFeedback.jsx:23, :36 | the feedback composer | new UI | M4 | - |
| WW-TIME-73 | Places the Cite button the next frame (drawing). | ReplyCiteButton.jsx:33 | a selection in a reply | new UI | M4 | - |
| WW-TIME-74 | The runtime trace every 3 s and on showing again. | RuntimeTrace.jsx:52-59 | the Runtime tab | new UI | M4 | - |
| WW-TIME-75 | Stops following a setting found by search after 10 s or the person's first input (drawing). | SettingsPage.jsx:245 | Settings search | new UI | M3 | - |
| WW-TIME-76 | Ends an install's note once no harness row shows, on the next task. | SettingsPage.jsx:264 | Settings, Agents and models | new UI | M3 | - |
| WW-TIME-77 | Reads an install request's failure a task later. | SettingsPage.jsx:605 | an install | new UI | M3 | - |
| WW-TIME-78 | Saves the panel animation setting 300 ms after the slider settles. | SettingsPage.jsx:799 | the slider | new UI | M3 | - |
| WW-TIME-79 | Frees an exported theme file's address once its download starts. | SettingsPage.jsx:835 | Export theme | new UI | M3 | - |
| WW-TIME-80 | Reveals a setting two frames after search picks it, and highlights it for 1.6 s (drawing). | SettingsPage.jsx:1176, :1188 | Settings search | new UI | M3 | - |
| WW-TIME-81 | Focuses the Snooze dialog's first field (drawing). | SnoozeDialog.jsx:59 | Snooze | new UI | M4 | - |
| WW-TIME-82 | Reads the Git state again 120 ms after a notification that changes the workspace. | SourceControlPanel.jsx:166-171 | the Source tab | new UI | M4 | - |
| WW-TIME-83 | Scrolls a pull request's details into view (drawing). | SourceControlPanel.jsx:303 | a pull request picked | new UI | M4 | - |
| WW-TIME-84 | Draws the terminal screens once per frame (drawing). | TerminalPanel.jsx:88 | terminal output | new UI | M4 | - |
| WW-TIME-85 | Connects a terminal pane again after its socket closes, 500 ms backing off to 5 s. | TerminalPanel.jsx:159 | a terminal socket closes | new UI | M4 | - |
| WW-TIME-86 | Watches a running terminal not shown again after its socket closes, the same way. | TerminalPanel.jsx:174 | same | new UI | M4 | - |
| WW-TIME-87 | Focuses the active terminal's command line (drawing). | TerminalPanel.jsx:199 | a terminal tab | new UI | M4 | - |
| WW-TIME-88 | Takes a sidebar row off the page 120 ms after it leaves the view (drawing). | ThreadSidebar.jsx:163 | scrolling | drop: the classic's way of drawing a long list | M1 | - |
| WW-TIME-89 | Measures the sidebar the next frame after it resizes (drawing). | ThreadSidebar.jsx:241 | a resize | drop: layout detail | M1 | - |
| WW-TIME-90 | Reads Codex's account, rate limits or usage again 100 or 250 ms after Codex says they changed. | UsagePage.jsx:138, :141, :144 | Usage, Codex | new UI | M3 | - |
| WW-TIME-91 | Reads the file tree, the diff and the open file again 120 ms after a notification that changes the workspace. | WorkspacePanel.jsx:233-246 | the Files and Diff tabs | new UI | M4 | - |
| WW-TIME-92 | Searches the workspace's files 180 ms after the words change. | WorkspacePanel.jsx:248-257 | file search | new UI | M4 | - |

## 9. Other window work found

| id | what the window does | where | when | home | M | risk |
|---|---|---|---|---|---|---|
| WW-WIN-1 | Restart continuation (Codex): reads `/api/recovery`; each turn that may already have done its work is left to the person with an error toast; the others are continued by `continueInterruptedTurns` (WW-WIN-2). | App.jsx:2794-2808, :2859 | every connect of every window, Codex | server: continues once and says so; announced | M2 | every window: two windows connecting after a restart both continue the same turn (read in code) |
| WW-WIN-2 | For each turn to continue: `thread/resume`; reads the turn back (`thread/turns/list`, else `thread/read`); a turn that ended meanwhile is cleared (`POST /api/recovery` clear); else `turn/start` with no input and the restart trigger; a failure is recorded (`POST /api/recovery` failed) and said. | turn-support.js:158-191 | WW-WIN-1 | server | M2 | every window (read in code) |
| WW-WIN-3 | Makes Codex's Pinned, Snoozed and Settled sections when missing (`threadSection/list`, `threadSection/create`); the other harnesses get them locally. | App.jsx:2526-2543, :2859 | every connect | server | M2 | every window (read in code) |
| WW-WIN-4 | A new connection drops the old one's approvals, questions and app requests, and the turns' kept progress, diffs and replies. | App.jsx:2855-2858, :4995-4999 | every connect | new UI | M1 | - |
| WW-WIN-5 | Follows again, on a new connection, the Codex threads it followed on the one that dropped (running turns, background tasks, sends on their way): `thread/resume` each, and takes its status. | App.jsx:2606-2623, :2850, :2889 | a reconnect, Codex | new UI: each UI follows what it needs | M2 | - |
| WW-WIN-6 | Opens the open thread again on a new connection, after any open asked for meanwhile; a thread the harness refuses three times stops reading as running. Skills and collaboration modes are read again. | App.jsx:2861-2892, :2897-2901 | every connect | new UI | M1 | - |
| WW-WIN-7 | Writes each listed thread's catalog snapshot that changed (runtime, provider, runtime profile, the thread as listed) to its record (`POST /api/thread-meta`), so it shows under another harness (`rememberThreadCatalog`). | App.jsx:2544-2573, :2590, thread-history-paging.js:213, :253 | every read of the thread list or of History's pages | server: keeps the snapshot as it sees the thread | M2 | every window (read in code) |
| WW-WIN-8 | Opening a thread first makes its lost managed worktree again (`POST /api/worktree/ensure`), and says where a folder left in its place went. | App.jsx:3978, :4062 | opening a thread with a folder (not projectless, not remote) | server: resuming a thread ensures it, for any UI | M1 | - |
| WW-WIN-9 | A thread the harness no longer has hides its shortcut (`catalogHidden`, `missingRuntimeThreadAt` in its record). | App.jsx:3993-3998 | opening such a thread | server | M1 | - |
| WW-WIN-10 | Opens a thread's project (`touchProject`, App.jsx:2369-2392): `POST /api/projects` with activate, which makes it the server's active project; the composer takes the project's defaults for picks not made since; with the project's automatic pull on, `POST /api/git/action` auto-pull. | App.jsx:4017; turn-support.js:399 | opening a thread, a project, or a send's worktree | new UI for the view; the automatic pull: server, once per opening | M1 | the server's active project follows whichever window opened one last (read in code) |
| WW-WIN-11 | Writes the opened thread's Trebell record again (`persistThreadWorkspaceContext`: the Git branch read, `POST /api/thread-meta`). | App.jsx:4062 | every open | server | M1 | - |
| WW-WIN-12 | Leaving a Codex thread with no turn running unsubscribes this connection from it (`thread/unsubscribe`). | App.jsx:3842-3847, :4020 | opening another thread, Codex | new UI | M2 | - |
| WW-WIN-13 | Codex project identity on open: the thread's harness project found or made, and set on the thread (`thread/metadata/update`). | App.jsx:4132-4149 | opening a Codex thread in a project | server | M2 | - |
| WW-WIN-14 | Desktop SnapShots: each window with the desktop bridge takes the pending SnapShots and each new one, attaches its image and accessibility text to its own composer, and acknowledges it (`attachSnapshot`, turn-support.js:656-673). | App.jsx:2132-2147 | a SnapShot captured, or waiting as the window opens | new UI, with the desktop app giving each SnapShot to one window | M4 | every window: two windows each attach the same SnapShot (read in code) |
| WW-WIN-15 | Tells the desktop app the saved background mode at startup. | App.jsx:2502-2504 | startup in the desktop app | drop: the desktop app reads the setting from the server itself | M4 | - |
| WW-WIN-16 | A background send and a multi-model run (`sendInBackground`, `sendModelFanout`, `startDetachedTurn`, turn-support.js:530-650): the send work of section 6 for each (worktree, thread, context, checkpoint, `turn/start` from the composer's access level, the turn marked running, the checkpoint linked, a launch whose answer never came looked for); then a failed draft stashed (`POST /api/stashes`) or given back, rows, and desktop notices "Multi-model run started", "Multi-model run needs attention", "Background task failed", "Background task needs attention" (`background-send-outcome.js:10-69`). | turn-support.js:530-650 | Ctrl+Enter from New task, a send with several models | server (submit); the notices: server (feed) | M4 | - |
| WW-WIN-17 | The window's wait for a compaction it asked for (`requestThreadCompaction`, turn-support.js:842-855, `settleCompactionWaiter`, App.jsx:2087-2092): ended by `thread/compacted`, a provider's compaction report, the compaction's error, or its 45 s or 10 minute limit; Compact's row follows it (`compactContext`, turn-support.js:857-875). | turn-support.js:842-875, App.jsx:2087-2095 | Compact, /compact, WW-SEND-7 | server: bounds its own wait and says how it ended; the new UI asks for Compact | M1 | - |
| WW-WIN-18 | Desktop notifications go through one function, off with the notifications setting and silent unless its sound is on. | App.jsx:1869-1872 | every notice above | server (feed); the open window shows them | M1; thread id M4 | with two UIs open, each would show the same notice (read in code) |

## 10. Work that can act on the wrong thread

All read in code. None of them is fixed here.

- WW-REQ-5: every tool call is answered with the window's state (`App.jsx:3253`), which is the root of the four tool rows below.
- WW-TOOL-8: mouse and keyboard control follows the composer's access level, not the calling thread's.
- WW-TOOL-12: `link_pull_request` links to the window's open thread, from its open project.
- WW-TOOL-14: `trebell_repo` reads the window's open project (not reached today).
- WW-TOOL-16: a delegated task's parent is the window's open thread.
- WW-REQ-6 and WW-REQ-7: Codex file changes are accepted by the composer's access level, not the thread's; `ui/e2e/visual.spec.js:2519` shows that the composer's latest pick decides.
- WW-QUEUE-8 and WW-QUEUE-18: a follow-up of the window's queue starts, or is steered, in the composer's access level at that moment, not the one it was queued in.

Related, though not a wrong thread: the window that creates a thread decides whether it gets the browser and computer tools (WW-NEW-2, WW-SEND-17); a thread the person left while it ran ends with no desktop notice (WW-NOTE-22); auto-settle and the snooze wake act only on threads of the window's harness and list (WW-TIME-26, WW-TIME-27); and the server's active project follows whichever window opened a project last (WW-WIN-10).

## 11. Work every open window does once

These run in each classic window that is open, so twice with two, and not at all while only the new UI is open, until the server takes them over: verification planning and its automatic turns (WW-NOTE-19, WW-VER-1, WW-VER-4), the snooze wake (WW-TIME-26), auto-settle (WW-TIME-27), restart continuation (WW-WIN-1, WW-WIN-2), Codex's sections (WW-WIN-3), the catalog snapshots (WW-NOTE-21, WW-WIN-7), the usage limit's queue hold (WW-NOTE-63), desktop SnapShots (WW-WIN-14) and desktop notifications (WW-WIN-18).

## 12. By milestone

- **M1.** The new UI answers the browser and computer tools of the threads whose sessions it holds, by the calling thread's own access level, which the server sends with each call (WW-TOOL-2 to WW-TOOL-11). The server answers `link_pull_request` and delegation for the calling thread (WW-TOOL-12, WW-TOOL-15, WW-TOOL-16), records browser receipts (WW-TOOL-6), and runs the submit for Native: the checks, the thread and its record, the checkpoint, the context, the compaction first, the turn's parameters (sections 5 and 6). Its feed says what needs the person, for the notices (WW-REQ-2, WW-REQ-9, WW-NOTE-22, WW-NOTE-64). The new UI shows questions, approvals and app requests (WW-REQ-1, WW-REQ-3, WW-REQ-8) and every drawing branch marked M1.
- **M2.** The server takes over, and announces, verification planning, auto-settle, the snooze wake, restart continuation and the catalog snapshots; it keeps one follow-up queue for every harness, taking over the follow-ups saved by classic windows; it decides Codex file changes by the thread's own access level; its hook alone answers `trebell_repo`; the submit covers Codex and the other harnesses (project identity, the thread's preview, collaboration modes, a Stop before Codex names the turn).
- **M3.** The Settings, harness setup and usage timers and notices.
- **M4.** The desktop app's main process answers the browser and computer tools with the window hidden; desktop notices carry the thread's id; goals, recipes, worktrees, background sends and multi-model runs move into the submit; the right panel's, terminal's, palette's and find's timers.
- **M5.** Focus and layout timers.

## 13. Against the ledger's rows marked "(moves to the server)"

`ledger.md` marks 38 rows whose logic the window runs today and a later milestone moves to the server. Where this list gives them another home or milestone:

- LEDGER-PANEL-170 (browser tools, M4) and LEDGER-DESK-11 (computer tools, M4): the new UI answers them from M1, by the calling thread's own access level, and the desktop app's main process, not the server, from M4 (WW-TOOL-2 to WW-TOOL-11).
- LEDGER-PANEL-171 (link a pull request, M4) and LEDGER-PANEL-172 (delegation refused, M4): the server, from M1, since Native calls them in M1 and the new UI may hold the session (WW-TOOL-12 to WW-TOOL-16).
- LEDGER-DESK-8 (computer control offered on Windows only, M4): the submit picks the tool groups from M1 (WW-NEW-2), told by the UI whether the desktop tools are there.
- LEDGER-THREAD-68 (auto-settle, M4), LEDGER-CONV-186, LEDGER-CONV-187, LEDGER-CONV-188, LEDGER-CONV-259, LEDGER-CONV-261 (verification, M4): the server from M2 (WW-TIME-27, WW-VER-1, WW-VER-4); the rows the new UI shows stay M4.
- LEDGER-COMP-161, LEDGER-COMP-162, LEDGER-COMP-165 (the window's follow-up queue, M1): the server from M2 (section 7); no Native thread uses the window's queue.

The others agree with this list: the thread's and turn's parameters and the send's context (LEDGER-COMP-148, LEDGER-COMP-150, LEDGER-COMP-151, LEDGER-CONV-185, LEDGER-CONV-195 to LEDGER-CONV-198, LEDGER-CONV-200, LEDGER-CONV-201, LEDGER-CONV-203, LEDGER-CONV-205) in the submit from M1; Codex's (LEDGER-COMP-130, LEDGER-COMP-138) from M2; goals, recipes, worktrees, background sends and runs (LEDGER-CONV-190, LEDGER-CONV-257, LEDGER-COMP-164, LEDGER-COMP-166 to LEDGER-COMP-171, LEDGER-PROJ-56) from M4.
