# 05 Requests

What the agent asks of the person, and how the new UI asks it: approvals, questions and forms, where each one shows, how it is answered, and which of the server's requests the new UI's hello says it answers. Stop and Force stop are 03-conversation's (CONV-STOP-01); what the conversation shows of a request in its turn is CONV-REQ-01; the agent's calls of the app's browser and computer tools are 12-desktop's (DESKTOP-TOOLS-01). Its words are in `strings.md` under `request.*`.

In M1 the new UI answers Trebell Native's approvals, the questions and approvals of other harnesses' threads that reach it, and refuses forms with a reason the turn can read. Which window a request goes to is the server's (WIRE-REQUEST-01): a request goes only to a window whose hello names its method.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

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

- **Milestone:** M1 (the agent socket), M2 (the Codex socket).
- **What is sent, and when:** the agent socket sends a window four kinds of request. The new UI's hello names, in `answers`, each method whose card or answer it has built (WIRE-HELLO-01), and from the hello on the server gives it only requests of those methods:

  | Method | Who asks | Answered by | In `answers` |
  |---|---|---|---|
  | `item/tool/requestApproval` | Trebell Native's tools (`src/agent-relay.mjs:1556`), and the relay harnesses' permission requests (`:3062`) | REQUEST-APPROVAL-01 | from the item that builds the approval card (M1) |
  | `item/tool/requestUserInput` | The relay harnesses' questions (`:3088`); Trebell Native asks none today | REQUEST-QUESTION-01 | from the item that builds the question card (M1) |
  | `mcpServer/elicitation/request` | An MCP server, through Trebell Native (`:1489-1491`) or a relay harness | REQUEST-FORM-01: refused in M1, the form card in M2 | from the item that builds the refusal (M1) |
  | `item/tool/call` | Trebell Native's calls of the app's browser and computer tools (`:1541`) | DESKTOP-TOOLS-01 (12-desktop) | from the item that builds those answers (M1) |

  From M2 the Codex socket's hello names Codex's approval methods too (`item/commandExecution/requestApproval`, `item/fileChange/requestApproval`, `item/permissions/requestApproval`, `applyPatchApproval`, `execCommandApproval`), its questions, forms and tool calls, once the new UI opens that socket (S2-3).
- **States:** a method not yet named (the server gives the window none of it) / named (the window answers each one).
- **Data:** the methods the relay sends (`serverRequest`, `src/agent-relay.mjs:3014-3030`; `PERSON_REQUESTS`, `:102`); the hello's `answers` (`helloParams`, `src/ui-protocol/hello.mjs:16`) and the routing by method (`takesRequest`, `src/window-hello.mjs:44`; `takes` and `holderFor`, `src/agent-relay.mjs:944-947`); the new UI's list, empty until the cards are built (`ANSWERED_REQUESTS`, `ui-next/src/socket/agent-socket.ts:23`); a request no window takes waits for one (WIRE-REQUEST-01).
- **Rules:**
  - A method joins `answers` in the same change that builds what answers it, never before: a hello never names a method the window would refuse.
  - The form is named in M1 although M1 refuses it: the refusal is an answer, with its reason, so a form of a turn the new UI sent never waits for a window that will not come. Naming it also means that a form handed over from a classic window that closed or reloaded while the form waited can come to the new UI, which refuses it too (REQUEST-FORM-01): the cost M1 pays until the form card, M2.
  - A request of a method the window did not name, if one ever comes, is refused at once with -32601 (WW-REQ-10).
  - Each request is answered on the socket it came on, under its id.
- **Example:** the hello of M1 once the approval card, the question card, the form refusal and the tool answers are built:

  ```
  → {"id":2,"method":"trebell/hello","params":{"protocol":1,"accepts":["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess"],"answers":["item/tool/requestApproval","item/tool/requestUserInput","mcpServer/elicitation/request","item/tool/call"]}}
  ```

- **Checks:**
  - a. Given M1 with this chapter's items built, then the new UI's hello on the agent socket names exactly the four methods of the table.
  - b. Given a classic window and the new UI open, and a Native turn the classic window sent, then that turn's approval goes to the classic window (WIRE-REQUEST-01).
  - c. Given only the new UI open and a Native turn it sent that asks an MCP form, then the new UI refuses it at once (REQUEST-FORM-01), and the turn goes on.
- **Test hooks:** schema `helloParams`; the e2e suite's record of the socket's outgoing frames.
- **Sources:** `src/agent-relay.mjs:102`, `:944-959`, `:1489-1491`, `:1541`, `:1556`, `:3014-3030`, `:3062`, `:3088`; `src/window-hello.mjs:44`; `ui-next/src/socket/agent-socket.ts:18-23`; WIRE-HELLO-01; WIRE-REQUEST-01; WW-REQ-1, WW-REQ-3, WW-REQ-8, WW-REQ-10.

## Where a request shows

### REQUEST-PLACE-01 Where a request shows

- **Milestone:** M1.
- **What the person sees:** a request of the thread shown is a card in its turn, after the step that waits on it, the working line reading "Waiting for you" (CONV-REQ-01). A request of another thread does not show in the thread shown: that thread's row says it waits (SIDEBAR-STATUS-01), the window's title counts it, and the desktop shows one notification for it (PRIN-ATTENTION-01); opening the thread shows its card. A request of a thread the new UI does not open in M1 (a thread of another harness) shows its card in that thread's lane, under the note that the thread runs in the classic UI, naming the thread it waits in, so it can be answered here. A card shows the moment it is asked, also while the thread's earlier turns load, and a card that comes while the view follows the end shows whole, with its buttons in view. Questions come one request at a time: while one shows, the next ones of its thread wait, and the card says how many more wait. A card the server settles without this window's answer (another window answered it, a Stop cancelled it, the harness withdrew it) becomes one line, "No longer waiting for an answer".
- **States:** waiting (the card) / answered (its line, CONV-REQ-01) / settled elsewhere / waiting behind another question.
- **Data:** the requests and their ids (WIRE-REQUEST-01); their end, `serverRequest/resolved` with `requestId` and `threadId` (`src/agent-relay.mjs:978`, `:990`); the record's `pending` (WIRE-FEED-03); the classic shows the open thread's approval first and names the other thread that asks (`approval-scope.js`; `threadLabel`, `ui/src/App.jsx:715`), and keeps its questions in a line, one shown at a time (`ui/src/App.jsx:3232`; `waiting`, `ui/src/components/QuestionModal.jsx:32`).
- **Rules:**
  - A card never takes the keyboard by itself: the person reaches it with Tab or F6 (LAYOUT-FOCUS-01), so typing in the composer never answers a card that comes up.
  - A card is part of the app's first code, inside PERF-BUDGET-01's first load: it shows and is answered with no code left to load (LEDGER-PERF-6).
  - A card never folds and no visibility setting hides it (CONV-REQ-01).
  - A request asked again under the same id (the server asks again on a new socket's `initialized`) takes the place of the card it was: one card per id.
- **Checks:**
  - a. Given a Native write waiting on its approval in the thread shown, then its card shows after the write's step, and the working line reads "Waiting for you".
  - b. Given an approval of thread B while thread A shows, then no card shows in A, B's row shows the needs-you mark and the title reads "(1) Trebell Code"; when B opens, its card shows in its turn.
  - c. Given a question of a Claude Code thread given to the new UI in M1, when that thread is picked, then its lane shows the note and the card, naming the thread, and the card can be answered.
  - d. Given two question requests of one thread, then one card shows, saying 1 more waits; once it is answered, the second shows.
  - e. Given a card shown, when `serverRequest/resolved` comes for it, then it becomes the line "No longer waiting for an answer".
  - f. Given a long thread scrolled to its end, when an approval comes after a command step, then the card shows whole with its buttons in view.
- **Test hooks:** `data-tb="turn.request"` with `data-tb-kind="approval|question|form"`, `data-tb-request-id` and `data-tb-state="waiting|answered|settled|moved|refused"` (CONV-REQ-01; `moved`, REQUEST-ANSWER-01); `data-tb="request.waitingIn"`; `data-tb="request.more"`.
- **Sources:** `src/agent-relay.mjs:965-991`; `ui/src/App.jsx:715`, `:3232`; `ui/src/components/QuestionModal.jsx:32`; CONV-REQ-01; PRIN-ATTENTION-01; PERF-BUDGET-01; LEDGER-REQ-1, LEDGER-REQ-7, LEDGER-REQ-11, LEDGER-REQ-54, LEDGER-REQ-55, LEDGER-REQ-56, LEDGER-PERF-6, LEDGER-THREAD-3.

## The cards

### REQUEST-APPROVAL-01 The approval card

- **Milestone:** M1 (`item/tool/requestApproval`), M2 (Codex's approval methods on the Codex socket).
- **What the person sees:** a card titled by what it asks: the harness's own title where it gives one (Trebell Native always does: "File write needs approval", "Command needs approval", "Browser action needs approval"); else "Command needs approval", "File changes need approval", "Network access needs approval", or, for a request of more access, "Additional access requested" with the access it asks for: network, filesystem, or both. Under the title, what is asked in plain words: Trebell Native says the action and why its access level asks ("Write src/parser.mjs. Supervised asks before each step other than reading this project's files."), with no tool's or policy's name. Then the command it would run, whole, in a code box that scrolls inside itself when long: shown even when the words above say what it does, so nobody allows a command without seeing it. Then the files a change touches, by their paths. Then the buttons: the harness's own choices, in its order, when it sent some; else Deny, Allow session, which reads "Allow commands this session" or "Allow edits this session" where the request says what the session covers, and Allow once, the main one.
- **States:** waiting / answering (the answer on its way) / answered / settled elsewhere / the answer not sent (REQUEST-ANSWER-01).
- **Data:** the request's params: `trebellTitle`, `reason`, `command`, `trebellNotice`, `toolCall` with its call id and kind, and for a relay harness `approvalOptions` and `trebellSessionScope`; Codex's `networkApprovalContext`, `permissions` and `trebellFileChanges` (M2) (`src/agent-relay.mjs:1556`, `:3062`); Trebell Native's card words, which never name a tool or a policy (`nativeApprovalCard`, `src/agent-relay.mjs:226-252`, its titles at `:183-223`); the classic's card (`ApprovalCard`, `ui/src/App.jsx:715-738`); the answers, `{decision}` with `accept`, `acceptForSession` or `decline`, or the option's own `decision` (WIRE-REQUEST-01; `approval-utils.js`).
- **Rules:**
  - The title, the words and the command come from the request as the server sends them; the card adds no words of its own about what the call does.
  - The command shows whole; a command of several lines keeps its lines.
  - An option the harness sent answers with its own decision, and its label is shown as sent.
  - Allow session is Trebell Native's session grant: the same kind of call does not ask again in that session (`acceptForSession`, `src/agent-relay.mjs:1545`, `:1562`).
- **Checks:**
  - a. Given a Native write of `src/parser.mjs` at Supervised, then the card reads "File write needs approval", then the action and why Supervised asks, and offers Deny, Allow session and Allow once.
  - b. Given a Native command `npm test`, then the card shows `npm test` in its code box under the words.
  - c. Given a relay harness's approval with `approvalOptions` "Allow" (`accept`) and "Reject" (`decline`), then the card offers exactly those, in that order, and "Reject" answers `decline`.
  - d. Given Allow once pressed, then the answer is `{"decision":"accept"}`, the card becomes its line ("Allowed once"), and the turn goes on.
- **Test hooks:** `data-tb="request.approval"` with `data-tb-request-id`; `data-tb="request.command"`; `data-tb="request.files"`; `data-tb="request.option"` with `data-tb-decision`.
- **Sources:** `src/agent-relay.mjs:183-252`, `:1545-1562`, `:3034-3080`; `ui/src/App.jsx:715-738`; WIRE-REQUEST-01; LEDGER-REQ-9, LEDGER-REQ-14, LEDGER-REQ-57, LEDGER-REQ-64, LEDGER-REQ-65.

### REQUEST-QUESTION-01 The question card

- **Milestone:** M1 (`item/tool/requestUserInput`), M2 (the digit keys that pick an option).
- **What the person sees:** a card titled with the harness that asks ("Claude Code asks"), holding each question of the request: its short header, the question, and its options, each with its label and the line that explains it; one option is picked, or several where the question takes several. Under the options, a field for an answer of the person's own and Attach files for files to go with that answer, both left out for a question that takes only its own options. Submit is off until every question that needs an answer has one (an option, words of the person's own or a file), and its tooltip says so; Cancel answers with no answers. A card with more questions of the same thread waiting says how many.
- **States:** waiting / answering / answered / cancelled / the answer not sent (REQUEST-ANSWER-01).
- **Data:** the request's `questions`, each `{id, header, question, options, allowMultiple, required, allowCustomAnswer}` (WIRE-REQUEST-01's example; `src/agent-relay.mjs:3082-3090`); the answer `{answers:{<id>:{answers:[...]}}}`, and Cancel's `{answers:{}}` (`ui/src/App.jsx:4977-4978`); an option answers with its `value` where it has one, else its label (`choiceValue`, `ui/src/components/QuestionModal.jsx:29`); files, uploaded as the composer's are (COMPOSER-ATTACH-01) and checked before the answer goes (`POST /api/attachments/validate`, `src/gui-server.mjs:3751`), which names a document by the file its text was extracted to; the classic's dialog (`ui/src/components/QuestionModal.jsx:32-104`).
- **Rules:**
  - A question that takes only its own options (`allowCustomAnswer` false) shows no field and no Attach files, and answers with the option picked.
  - A question marked not required may be left without an answer.
  - Files go with their own question's answer only: up to 100 files across the card, a file refused for its size is named while the files taken stay, and a remove takes only its own file.
  - A question can be answered immediately without files. Picking files blocks Submit from the start of loading the file helper through upload. New text stays with that question. An earlier upload or removal never clears a later picker error.
  - Escape with the keyboard in the card is its Cancel (REQUEST-ANSWER-01).
- **Checks:**
  - a. Given a question with options "node --test" and "vitest", when the person picks "node --test" and presses Submit, then the answer is `{"answers":{"q1":{"answers":["node --test"]}}}`.
  - b. Given two questions and only the first answered, then Submit is off and its tooltip says every question needs an answer.
  - c. Given a question that takes only its options, then the card shows no field and no Attach files.
  - d. Given a Word document attached to an answer, then it is named with the file its text was extracted to.
  - e. Given a double click on Submit, then one answer is sent, and the next question's card answers nothing.
  - f. Given a file picked while the upload helper loads, cancelling the question prevents any upload from starting. The next question gets neither its files nor its answer.
- **Test hooks:** `data-tb="request.question"` with `data-tb-request-id`; `data-tb="question.option"` with `aria-pressed`; `data-tb="question.own"`; `data-tb="question.attach"`; `data-tb="question.file"`; `data-tb="question.submit"`; `data-tb="question.cancel"`.
- **Sources:** `ui/src/components/QuestionModal.jsx:29-104`; `ui/src/App.jsx:3232`, `:4977-4978`; `src/agent-relay.mjs:3082-3090`; WIRE-REQUEST-01; LEDGER-REQ-1, LEDGER-REQ-3, LEDGER-REQ-4, LEDGER-REQ-10, LEDGER-REQ-12.

### REQUEST-ANSWER-01 Answering a card

- **Milestone:** M1.
- **What the person sees:** a press on a card's button answers that card, once: the buttons go quiet while the answer is on its way, and the card then becomes its line, which says what was answered ("Allowed once", "Allowed for this session", "Denied", the option chosen, "Answered", "Cancelled"). With the keyboard in a question card, Escape is its Cancel; no Escape answers an approval card. An answer that cannot reach the server keeps the card as it was, with the person's choice, answers and files, says the answer was not sent, with the reason, and offers Send again. Once the connection is back, the server asks the request again on it, under the same id, if it still waits for this window, and Send again answers it. If the server gave the request to another window while this one was away (a classic window open beside it), the card offers nothing more to press and reads "Waiting for an answer in another window" until that window answers it or it ends, and then "No longer waiting for an answer".
- **States:** waiting / answering / answered / not sent / waiting in another window.
- **Data:** the answer, sent on the socket the request came on under its id (WIRE-SOCKET-01; WW-REQ-1, WW-REQ-8); a socket that closes hands each request it held at once to the newest open window that answers its method, and a request no open window answers waits, to be asked of the next window whose `initialized` comes, under the same id (the close, `src/agent-relay.mjs:3130-3138`; `askAgain` and `holderFor`, `:947-959`; WIRE-REQUEST-01); a window is asked every request that waits for it as its `initialized` comes, before the server answers anything the window asks after that (`:3111`); an answer from a window that no longer holds its request is dropped (`:3107`), and `serverRequest/resolved` goes to the request's holder only (`:978`, `:990`); whether the thread still waits on the person, its record's `pending` (WIRE-FEED-03); the classic answers a card once, only to a press aimed at it (`answeringClick` and `ignorePressRest`, `ui/src/App.jsx:715-719`; `ui/src/components/ThreadSidebar.jsx:38-46`).
- **Rules:**
  - One answer per card: the second click of a double click, even one that moved a few pixels, or a held Enter, answers nothing more, never lands on the next card that comes up under the pointer, and selects nothing on the page behind (COMPONENT-PRESS-01).
  - An Escape that answers a question does nothing else: no command bound to Escape runs, so the turn that asked keeps running (KEYS-LAYER-01).
  - Only a press of its own answers: an Escape already held down as the card comes up, or pressed while the keyboard is outside the card, answers nothing.
  - A card's answer goes on the connection the request came on. A card of a connection that has since dropped waits for the new one. The server asks again on it, under the same id, every request that still waits for this window, before it answers anything the window asks after its `initialized`: such a request takes its card's place (one card per id, REQUEST-PLACE-01). A card whose request has not come again by the first such answer went to another window meanwhile, or was settled (WIRE-REQUEST-01): it offers nothing more to press, and reads "Waiting for an answer in another window" while its thread's record still has `pending` of the card's kind, else "No longer waiting for an answer".
- **Checks:**
  - a. Given two approvals waiting, one after the other, when the person double clicks Allow once on the first, then only the first is answered, once, and the second still waits.
  - b. Given a question card with the keyboard in it, when the person presses Escape twice quickly, then one Cancel is sent and no other command runs.
  - c. Given only the new UI open and its socket dropped before an answer goes, then the card says the answer was not sent and offers Send again; once the socket is back and the request is asked again, Send again answers it once.
  - d. Given a classic window open too and an approval card waiting in the new UI, when the new UI's socket drops before the answer goes and comes back, then the classic window has the approval, and once the server has answered the new connection's first read, the new UI's card reads "Waiting for an answer in another window" with no Send again; once the classic window answers it, the card reads "No longer waiting for an answer".
- **Test hooks:** `data-tb="request.notSent"` with `data-tb="request.sendAgain"`; `data-tb="request.moved"`; `data-tb="turn.request"` with `data-tb-state` (`moved` while the request waits in another window).
- **Sources:** `src/agent-relay.mjs:947-959`, `:978`, `:990`, `:3106-3107`, `:3111`, `:3130-3138`; WIRE-REQUEST-01; WIRE-FEED-03; `ui/src/App.jsx:715-719`; `ui/src/components/ThreadSidebar.jsx:38-46`; LEDGER-REQ-2, LEDGER-REQ-5, LEDGER-REQ-6, LEDGER-REQ-8, LEDGER-REQ-13, LEDGER-REQ-55, LEDGER-REQ-57.

### REQUEST-FORM-01 A form, refused in M1

- **Milestone:** M1 (refused, with the turn told why and a warning in the turn), M2 (the form card, before the Labs preview).
- **What the person sees:** when an MCP server asks, through a turn, for a form the person should fill in, M1's new UI does not show the form: it refuses it at once, and the turn shows a warning, one line: "{server} asked for a form, which this version of the new UI cannot show. It was refused, and the turn was told why." The turn goes on with that answer. The warning stays in view after the turn folds, in its place (CONV-REQ-01), in the window that refused it. A form can also be handed over to the new UI from another window: when the window that held it closes or reloads while it waits, the server gives it to the newest open window that answers forms (WIRE-REQUEST-01), which may be the new UI. The new UI refuses such a form too, in the same words, and its warning shows where that thread's requests show (REQUEST-PLACE-01).
- **States:** refused (the warning shown).
- **Data:** the form request, `mcpServer/elicitation/request` with `threadId`, `serverName`, `message` and `requestedSchema` (WIRE-REQUEST-01; Trebell Native's, `src/agent-relay.mjs:1489-1491`); a form whose window closed, handed to the newest open window that answers its method (the close, `src/agent-relay.mjs:3130-3138`; `holderFor` and `askAgain`, `:947-959`); the refusal, an error answer whose message the turn reads: the server rejects the request with it (`src/agent-relay.mjs:3106-3107`), so the MCP server's call fails with that reason; the warning is the turn's notice of kind `form` (CONV-NOTICE-01).
- **Rules:**
  - The window answers the form at once, never leaving it waiting: the answer is the error -32601 with the message "The new UI of Trebell Code cannot show forms yet, so this form was not filled in." This message is sent, not shown, so it is not a string of the UI's.
  - A form is refused whichever window's turn it is of: a turn this window sent, or a turn whose window closed or reloaded and whose form was handed over, since this window cannot show a form and must never keep one waiting. So in M1, a classic window that reloads while its turn's form waits is not asked that form again when the new UI is the newest other window open: the MCP server's call fails with the refusal's reason. The form card of M2 ends this.
  - The warning names the MCP server as the request does; it is kept with its turn in the window's store, and does not come back after a reload.
  - The form card of M2 takes the refusal's place in the same item that builds it.
- **Checks:**
  - a. Given a Native turn the new UI sent whose MCP server asks for a form, then the new UI answers at once with -32601 and the message, and the turn shows the warning naming the server, as a warning.
  - b. Given that turn finished and folded, then the warning is still in view.
  - c. Given a classic window holding a form of a turn it sent, and the new UI open, when the classic window reloads, then the new UI is given the form and answers it at once with -32601 and the message, and the reloaded classic window is not asked it.
- **Test hooks:** `data-tb="turn.notice"` with `data-tb-kind="form"` and `data-tb-tone="warning"` (CONV-NOTICE-01); `data-tb="turn.request"` with `data-tb-kind="form"` and `data-tb-state="refused"`.
- **Sources:** `src/agent-relay.mjs:947-959`, `:1489-1491`, `:3106-3107`, `:3130-3138`; WIRE-REQUEST-01; CONV-REQ-01; CONV-NOTICE-01; WW-REQ-3, WW-REQ-10.

## Later

- **M2:** the form card for MCP servers and the ACP harnesses' forms; Codex's approvals, questions, forms and auto review denials (a request row with Allow anyway and Dismiss) on the Codex socket; the digit keys that pick a question's option; user verification.
- **M4:** an app request's own approval and its close button (LEDGER-REQ-37 to LEDGER-REQ-41).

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
| LEDGER-REQ-57 | REQUEST-APPROVAL-01, REQUEST-ANSWER-01; Codex's older shapes come with the Codex socket, M2 |
| LEDGER-REQ-64 | REQUEST-APPROVAL-01 |
| LEDGER-REQ-65 | REQUEST-APPROVAL-01 (the title and the access named); Codex's permission requests come with the Codex socket, M2 |
