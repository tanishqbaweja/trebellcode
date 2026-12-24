# 05 Requests

What the agent asks of the person, and how the new UI asks it: approvals, questions and forms, where each one shows, how it is answered, and which of the server's requests the new UI's hello says it answers. Stop and Force stop are 03-conversation's (CONV-STOP-01); what the conversation shows of a request in its turn is CONV-REQ-01; the agent's calls of the app's browser and computer tools are 12-desktop's (DESKTOP-TOOLS-01). Its words are in `strings.md` under `request.*`.

The new UI answers approvals and questions on the agent socket. From M2 it also answers typed forms there, including on a thread it can watch but cannot start. A request goes only to a window whose hello names its method (WIRE-REQUEST-01).

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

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

- **Milestone:** M1.
- **What the person sees:** a request of the thread shown is a card in its turn, after the step that waits on it, the working line reading "Waiting for you" (CONV-REQ-01). A request of another thread does not show in the thread shown: that thread's row says it waits (SIDEBAR-STATUS-01), the window's title counts it, and the desktop shows one notification for it (PRIN-ATTENTION-01); opening the thread shows its card. A request of a thread the new UI does not open in M1 (a thread of another harness) shows its card in that thread's lane, under the note that the thread runs in the classic UI, naming the thread it waits in, so it can be answered here. A card shows the moment it is asked, also while the thread's earlier turns load, and a card that comes while the view follows the end shows whole, with its buttons in view. Questions come one request at a time: while one shows, the next ones of its thread wait, and the card says how many more wait. A card the server settles without this window's answer (another window answered it, a Stop cancelled it, the harness withdrew it) becomes one line, "No longer waiting for an answer".
- **States:** waiting (the card) / answered (its line, CONV-REQ-01) / settled elsewhere / waiting behind another question.
- **Data:** the requests and their ids (WIRE-REQUEST-01); their end, `serverRequest/resolved` with `requestId` and `threadId` (`src/agent-relay.mjs:978`, `:990`); the record's `pending` (WIRE-FEED-03); the classic shows the open thread's approval first and names the other thread that asks (`approval-scope.js`; `threadLabel`, `ui/src/App.jsx:715`), and keeps its questions in a line, one shown at a time (`ui/src/App.jsx:3232`; `waiting`, `ui/src/components/QuestionModal.jsx:32`).
- **Rules:**
  - A card never takes the keyboard by itself: the person reaches it with Tab or F6 (LAYOUT-FOCUS-01), so typing in the composer never answers a card that comes up.
  - A card is part of the app's first code, inside PERF-BUDGET-01's first load: it shows and is answered with no code left to load (LEDGER-PERF-6).
  - A card never folds and no visibility setting hides it (CONV-REQ-01).
  - A request asked again under the same id (the server asks again on a new socket's `initialized`) takes the place of the card it was: one card per id.
  - A typed form stays in the order it came, even beside an approval after the same step. It can be answered in an open relay viewer without starting or resuming the harness. Its controls fit a narrow lane, and expanding or closing it keeps a view following the end at the end.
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

- **Milestone:** M1, M2 (what Codex asks: more access, an app's tool, a page to open, a device check).
- **What the person sees:** a card titled by what it asks: the harness's own title where it gives one (Trebell Native always does: "File write needs approval", "Command needs approval", "Browser action needs approval"); else "Command needs approval", "File changes need approval", "Network access needs approval", or, for a request of more access, "Additional access requested" with the access it asks for: network, filesystem, or both. Under the title, what is asked in plain words: Trebell Native says the action and why its access level asks ("Write src/parser.mjs. Supervised asks before each step other than reading this project's files."), with no tool's or policy's name. Then the command it would run, whole, in a code box that scrolls inside itself when long: shown even when the words above say what it does, so nobody allows a command without seeing it. Then the files a change touches, by their paths, and how many more there are where the request names some of them only. For a page to open, its address, as a link that opens in the browser. Then the buttons: the harness's own choices, in its order, when it sent some; else Deny, Allow session, which reads "Allow commands this session" or "Allow edits this session" where the request says what the session covers, and Allow once, the main one.
- **States:** waiting / answering (the answer on its way) / answered / settled elsewhere / the answer not sent (REQUEST-ANSWER-01).
- **Data:** the request's params: `trebellTitle`, `reason`, `command`, `trebellNotice`, `toolCall` with its call id and kind, and for a relay harness `approvalOptions` and `trebellSessionScope`; Codex's `networkApprovalContext`, `permissions` and `trebellFileChanges` (M2) (`src/agent-relay.mjs:1556`, `:3062`); Trebell Native's card words, which never name a tool or a policy (`nativeApprovalCard`, `src/agent-relay.mjs:226-252`, its titles at `:183-223`); the classic's card (`ApprovalCard`, `ui/src/App.jsx:715-738`); the answers, `{decision}` with `accept`, `acceptForSession` or `decline`, or the option's own `decision` (WIRE-REQUEST-01; `approval-utils.js`).
- **Rules:**
  - The title, the words and the command come from the request as the server sends them; the card adds no words of its own about what the call does.
  - The command shows whole; a command of several lines keeps its lines.
  - The host a request wants to reach shows before the words about it. Only an `http` or `https` address is a link; any other shows as words.
  - An option the harness sent answers with its own decision, and its label is shown as sent. When a card moves to another window, keep its option order and show the warning with the choice it names. Never add an unavailable session choice. Cancel this request is not Stop.
  - Allow session is Trebell Native's session grant: the same kind of call does not ask again in that session (`acceptForSession`, `src/agent-relay.mjs:1545`, `:1562`).
- **Checks:**
  - a. Given a Native write of `src/parser.mjs` at Supervised, then the card reads "File write needs approval", then the action and why Supervised asks, and offers Deny, Allow session and Allow once.
  - b. Given a Native command `npm test`, then the card shows `npm test` in its code box under the words.
  - c. Given a relay harness's approval with `approvalOptions` "Allow" (`accept`) and "Reject" (`decline`), then the card offers exactly those, in that order, and "Reject" answers `decline`.
  - d. Given Allow once pressed, then the answer is `{"decision":"accept"}`, the card becomes its line ("Allowed once"), and the turn goes on.
- **Test hooks:** `data-tb="request.approval"` with `data-tb-request-id`; `data-tb="request.command"`; `data-tb="request.files"`; `data-tb="request.moreFiles"`; `data-tb="request.link"`; `data-tb="request.option"` with `data-tb-decision`.
- **Sources:** `src/agent-relay.mjs:183-252`, `:1545-1562`, `:3034-3080`; `ui/src/App.jsx:715-738`; WIRE-REQUEST-01; LEDGER-REQ-9, LEDGER-REQ-14, LEDGER-REQ-57, LEDGER-REQ-64, LEDGER-REQ-65.

### REQUEST-QUESTION-01 The question card

- **Milestone:** M1 (`item/tool/requestUserInput`), M2 (the digit keys that pick an option).
- **What the person sees:** a card titled with the harness that asks ("Claude Code asks"), holding each question of the request: its short header, the question, and its options, each with its label and the line that explains it; one option is picked, or several where the question takes several. Under the options, a field for an answer of the person's own and Attach files for files to go with that answer, both left out for a question that takes only its own options. Submit is off until every question that needs an answer has one (an option, words of the person's own or a file), and its tooltip says so; Cancel answers with no answers. A card with more questions of the same thread waiting says how many.
- **States:** waiting / answering / answered / cancelled / the answer not sent (REQUEST-ANSWER-01).
- **Data:** the request's `questions`, each `{id, header, question, options, allowMultiple, required, allowCustomAnswer}` (WIRE-REQUEST-01's example; `src/agent-relay.mjs:3082-3090`); the answer `{answers:{<id>:{answers:[...]}}}`, and Cancel's `{answers:{}}` (`ui/src/App.jsx:4977-4978`); an option answers with its `value` where it has one, else its label (`choiceValue`, `ui/src/components/QuestionModal.jsx:29`); files, uploaded as the composer's are (COMPOSER-ATTACH-01) and checked before the answer goes (`POST /api/attachments/validate`, `src/gui-server.mjs:3751`), which names a document by the file its text was extracted to; the classic's dialog (`ui/src/components/QuestionModal.jsx:32-104`).
- **Rules:**
  - A question marked `secret` hides what is typed and takes no files. Its answer goes to the harness and shows nowhere in the window.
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
- **What the person sees:** a press on a card's button answers that card, once: the buttons go quiet while the answer is on its way, and the card then becomes its line, which says what was answered ("Allowed once", "Allowed for this session", "Denied", the option chosen, "Answered", "Cancelled"). With the keyboard in a question or form card, Escape is its Cancel; no Escape answers an approval card. An answer that cannot reach the server keeps the card as it was, with the person's choice, answers and files, says the answer was not sent, with the reason, and offers Send again. Once the connection is back, the server asks the request again on it, under the same id, if it still waits for this window, and Send again answers it. If the server gave the request to another window while this one was away (a classic window open beside it), the card offers nothing more to press and reads "Waiting for an answer in another window" until that window answers it or it ends, and then "No longer waiting for an answer".
- **States:** waiting / answering / answered / not sent / waiting in another window.
- **Data:** the answer, sent on the socket the request came on under its id (WIRE-SOCKET-01; WW-REQ-1, WW-REQ-8); a socket that closes hands each request it held at once to the newest open window that answers its method, and a request no open window answers waits, to be asked of the next window whose `initialized` comes, under the same id (the close, `src/agent-relay.mjs:3130-3138`; `askAgain` and `holderFor`, `:947-959`; WIRE-REQUEST-01); a window is asked every request that waits for it as its `initialized` comes, before the server answers anything the window asks after that (`:3111`); an answer from a window that no longer holds its request is dropped (`:3107`), and `serverRequest/resolved` goes to the request's holder only (`:978`, `:990`); whether the thread still waits on the person, its record's `pending` (WIRE-FEED-03); the classic answers a card once, only to a press aimed at it (`answeringClick` and `ignorePressRest`, `ui/src/App.jsx:715-719`; `ui/src/components/ThreadSidebar.jsx:38-46`).
- **Rules:**
  - One answer per card: the second click of a double click, even one that moved a few pixels, or a held Enter, answers nothing more, never lands on the next card that comes up under the pointer, and selects nothing on the page behind (COMPONENT-PRESS-01).
  - An Escape that answers a question or form does nothing else: no command bound to Escape runs, so the turn that asked keeps running (KEYS-LAYER-01).
  - Only a press of its own answers: an Escape already held down as the card comes up, or pressed while the keyboard is outside the card, answers nothing.
  - A card's answer goes on the connection the request came on. A card of a connection that has since dropped waits for the new one. The server asks again on it, under the same id, every request that still waits for this window, before it answers anything the window asks after its `initialized`: such a request takes its card's place (one card per id, REQUEST-PLACE-01). A card whose request has not come again by the first such answer went to another window meanwhile, or was settled (WIRE-REQUEST-01): it offers nothing more to press, and reads "Waiting for an answer in another window" while its thread's record still has `pending` of the card's kind, else "No longer waiting for an answer".
- **Checks:**
  - a. Given two approvals waiting, one after the other, when the person double clicks Allow once on the first, then only the first is answered, once, and the second still waits.
  - b. Given a question card with the keyboard in it, when the person presses Escape twice quickly, then one Cancel is sent and no other command runs.
  - c. Given only the new UI open and its socket dropped before an answer goes, then the card says the answer was not sent and offers Send again; once the socket is back and the request is asked again, Send again answers it once.
  - d. Given a classic window open too and an approval card waiting in the new UI, when the new UI's socket drops before the answer goes and comes back, then the classic window has the approval, and once the server has answered the new connection's first read, the new UI's card reads "Waiting for an answer in another window" with no Send again; once the classic window answers it, the card reads "No longer waiting for an answer".
- **Test hooks:** `data-tb="request.notSent"` with `data-tb="request.sendAgain"`; `data-tb="request.moved"`; `data-tb="turn.request"` with `data-tb-state` (`moved` while the request waits in another window).
- **Sources:** `src/agent-relay.mjs:947-959`, `:978`, `:990`, `:3106-3107`, `:3111`, `:3130-3138`; WIRE-REQUEST-01; WIRE-FEED-03; `ui/src/App.jsx:715-719`; `ui/src/components/ThreadSidebar.jsx:38-46`; LEDGER-REQ-2, LEDGER-REQ-5, LEDGER-REQ-6, LEDGER-REQ-8, LEDGER-REQ-13, LEDGER-REQ-55, LEDGER-REQ-57.

### REQUEST-FORM-01 Typed forms and permission questions on the agent socket

- **Milestone:** M1 (refusal), M2 (form card for Native, Claude Code and ACP).
- **What the person sees:** a card in the turn, headed "{server} asks", with the instructions, labelled fields in the supplied order and Cancel, Decline and Submit. Each field shows its hint, any default and, where needed, Required. A long card scrolls inside itself with the actions in reach. A failed check shows the first problem inside the card, keeping all the entries. After a successful send only "Answered", "Declined" or "Cancelled" remains, even after the turn folds. A Claude Code request for permission alone has Allow session and Allow once instead of the fields and Submit, with a line naming how long the person allowed it.
- **States:** waiting / invalid / answer not sent / answered / moved / settled / refused.
- **Data:** `mcpServer/elicitation/request`, its `threadId`, `serverName`, `message`, `requestedSchema` and `_meta.trebell_source` (WIRE-REQUEST-01). The relay supplies the owning thread even when a harness uses another id. Native can omit `mode`; otherwise it is `form`.
- **Rules:**
  - A typed form takes only a flat object with at least one usable property. Every required key must name a field. If even one property, choice, default or rule cannot be represented safely, refuse the whole request. Never offer a grant on a typed form. Refuse a link, a device challenge or a mixture of a permission and fields.
  - A permission question is the one exception to refusing a request without fields. It needs the relay's own thread id, a server name and a nonblank message, `mode:"form"`, an object schema with an explicit empty properties object and no requirements, and exactly `_meta:{trebell_source:"claude",persist:["session"]}`. A handover can arrive before the list: never offer an Allow until the owner is known to be Claude Code. Refuse a different owner, extra metadata or a missing or malformed schema.
  - Show the server name and the entire message as plain text, then Cancel, Decline, Allow session and Allow once. These follow REQUEST-ANSWER-01, including local Escape for Cancel. Show the same Allow result lines as an approval. Never answer from a thread's access level or an earlier choice. Only Allow session asks the adapter to remember this answer for this server and message; no permission is saved in the window (WIRE-REQUEST-01).
  - Show strings as text fields, numbers and integers as number fields, booleans as checkboxes, a single choice as a list and several choices as a labelled group of checkboxes. Titles and instructions are plain text, never markup. If there is no field title, use its key. Show option titles but send their values.
  - Use a multiline field for a string default with line feeds. Refuse a default with a carriage return that the field would change. A password field is never collected here, even if optional. Reject a required choice if none of its values can pass the string checks, and a required group if its limit is zero.
  - Check required entries, string lengths and formats, finite numbers, whole numbers, lower and upper bounds, offered choices and selection counts. An address is only text: reject unescaped whitespace, never open or repair it. An empty required selection is missing. Omit empty optional fields. Keep false and zero. Editing clears the problem and the next Submit checks the whole form again.
  - Submit gives `action:"accept"`, the typed `content` of just these fields and `_meta:null`. Decline and Cancel give their own actions with `_meta:null` and no values: omit `content` for ACP, use `content:null` otherwise. Each action, including a local Escape for Cancel, follows REQUEST-ANSWER-01.
  - The draft stays with the waiting request, not the composer. Switching threads, scrolling a row away or getting the same request back after a drop does not lose it. A changed request, a handoff or a withdrawal ends that draft. Never repeat an entry in the result line, a log, saved data or another thread.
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

## Later

- **M2:** Codex's auto review denials (a request row with Allow anyway and Dismiss); the digit keys that pick a question's option.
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
| LEDGER-REQ-57 | REQUEST-APPROVAL-01, REQUEST-ANSWER-01, WIRE-CODEX-02 (Codex's older shapes) |
| LEDGER-REQ-64 | REQUEST-APPROVAL-01 |
| LEDGER-REQ-65 | REQUEST-APPROVAL-01 (the title and the access named), WIRE-CODEX-02 |
