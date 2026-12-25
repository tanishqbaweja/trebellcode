# 04 Composer

How the person writes and sends a message: the text box and its keys, earlier messages, drafts, files, the @ and / menus, the model, Thinking, Speed and access level pickers, Send and why it may be off, what happens after a send, follow-ups while a turn runs and the queue they wait in, and the context meter with Compact. The composer's place in the window is 01-layout's (LAYOUT-COMPOSER-01, LAYOUT-START-01); Stop is 03-conversation's (CONV-STOP-01); what a send does on the server is 15-wire's (WIRE-SUBMIT-01 to WIRE-SUBMIT-05). Its words are in `strings.md` under `composer.*`.

The composer sends to the thread's own harness, in a project's own folder or a General chat. Every send is one submit, and the server runs every step of it (PRIN-THIN-01): the composer keeps the draft, shows the picks, and says what the server answers.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

- 2026-12-25 (S3-10): COMPOSER-SLASH-01: `/usage` opens Usage.
- 2026-12-25 (S2-land): COMPOSER-FOLLOW-01: a message typed before the harness's models are read goes to the thread's own model (check h). COMPOSER-SEND-01: a press on Send while the models load waits for them (check f).
- 2026-12-25 (S3-7): COMPOSER-CONTEXT-01: the tooltip's two lines on what the turn and the thread cost are built, with when they say nothing.
- 2026-12-25 (S3-4): COMPOSER-MODEL-01: the thread's own provider and the lines of the others are built. A picker whose own provider has no model to offer still opens where another one has a key, and says why under the name of its own. A provider's line that failed has Retry under it (`composer.model.retry`), and a model of another provider names that one for the tests.
- 2026-12-25 (S2-claude): COMPOSER-FOLLOW-01: a message sent into an OpenCode 2 turn no longer waits for its command either (check g). COMPOSER-SLASH-01: OpenCode 2's commands run, and so do commands kept in folders (check h). COMPOSER-ATTACH-01: a picture goes as what it is, whatever its name ends with (check f).
- 2026-12-24 (S2-claude): COMPOSER-EFFORT-01: Claude Code's levels over a limit are off with whose limit it is (check e), None turns its thinking off (check f), and Ultracode is a switch (check g). COMPOSER-ACCESS-01: Auto says when the model has none (check f).
- 2026-12-24 (S2-claude): COMPOSER-HARNESS-03: a switch that would end Claude Code's background work asks first (check c).
- 2026-12-24 (S2-claude): COMPOSER-FOLLOW-01: a message sent into a Claude Code turn no longer cuts off the command that runs (check g).
- 2026-12-24 (S2-claude): COMPOSER-HARNESS-01: a model, level or speed picked while Claude Code works reaches the turn that runs, and no longer costs its background work (check f).
- 2026-12-24 (M3-spec): COMPOSER-HARNESS-02 and COMPOSER-PICKS-01: a draft starts as "New threads start with" in Settings says, for its project too, or on the second choice while a plan is used up; harnesses that are switched off are not offered, and a profile shows its colour. The classic UI's Default model counts in the classic UI alone. COMPOSER-HARNESS-03: the picker is named Profile, as a profile is not an account, and serves Codex too. COMPOSER-MODEL-01: the picker of a Trebell Native thread lists the models of the thread's own provider, then opens those of every other provider with a key; a model the installed version of a harness does not know stands last with the version it needs, and a project's own models are listed. COMPOSER-SEND-01 and COMPOSER-SLASH-01: Configure and `/model` open Settings at the provider's key or the harness's row, and a skill that is switched off is not in the menu. COMPOSER-CONTEXT-01: the meter's tooltip says what the turn and the thread cost. COMPOSER-DRAFT-01: a draft keeps the servers and skills switched for it. Reason: 10-usage (USAGE-COUNT-01), 17-harnesses, 18-connections (CONNECT-SKILLS-01, CONNECT-SCOPE-01) and 19-providers.
- 2026-12-24 (S2-flow): COMPOSER-SEND-01: behind a turn that ended with a proposed plan the empty composer's button is Carry it out (CONV-PROPOSAL-01).
- 2026-12-24 (S2-acp2): COMPOSER-SLASH-01: the skills of Codex, Cursor and Antigravity are in the menu (check h).
- 2026-12-24 (S2-acp2): COMPOSER-SLASH-01: Compact runs in every harness (check g).
- 2026-12-24 (S2-acp2): COMPOSER-FOLLOW-01: Grok Build and Antigravity take a message into their running turn (check e), and one an agent takes in as its turn ends stands in that turn (check c).
- 2026-12-24 (S2-flow): COMPOSER-CONTINUE-01: a stopped or failed turn goes on without a message.
- 2026-12-24 (S2-flow): COMPOSER-FOLLOW-01: a message that just missed its turn goes next (check c), and a command of the agent's is queued during a turn (check f).
- 2026-12-24 (S2-asks): COMPOSER-ACCESS-01: a level that Claude Code's settings or an organization's Codex rules turn off shows as off with whose settings do it, and a thread on it sends once another one is picked.
- 2026-12-24 (S2-codex): COMPOSER-HARNESS-02: Codex as the app's default counts once the first run is done, since every fresh install names it (check d).
- 2026-12-24 (S2-codex): COMPOSER-HARNESS-01 takes Codex in: its thread's own level and speed, which Codex keeps, and its speeds by Codex's names.
- 2026-12-24 (S2-rows): COMPOSER-MODEL-01: what a harness says of a model shows under its name. COMPOSER-SLASH-01: a command's description takes one line, whole in its tooltip. COMPOSER-CONTEXT-01: a thread opened again shows its newest reading at once. COMPOSER-QUEUE-01: a queued message whose start failed says why until it goes, and a note about a message goes with it.
- 2026-12-24 (S2-sends): One composer for every harness. New: COMPOSER-HARNESS-01 (a harness's own models, options, working mode, agent and commands), COMPOSER-HARNESS-02 (where a new thread runs) and COMPOSER-HARNESS-03 (the account a thread goes on with). COMPOSER-SEND-01 loses the reasons of a harness switch. COMPOSER-SLASH-01, COMPOSER-FOLLOW-01 and COMPOSER-QUEUE-01 cover every harness. Replaces U2-3's reply step for Cursor alone.
- 2026-12-24 (M1-LEDGER): COMPOSER-QUEUE-01: a queued message the server could not start stays first in the queue and says why (check i). It is no turn, so no turn's error stands for it. COMPOSER-DRAFT-01: New thread pressed again keeps the unsent draft (check e), and one for another project waits behind Restore unsent draft. COMPOSER-SENT-01 check d covers a press on Send too.
- 2026-12-22 (U2-3): COMPOSER-SEND-01 distinguishes a passive viewer from an existing Cursor thread the person chose to reply to. Its choices belong to its own harness, never to a matching Native model.
- 2026-12-22 (M1 review): COMPOSER-SEND-01 keeps a held button press bound to the original action and target.

- 2026-12-21 (M1 integration): Drafts retain their destination across windows. A new send waits for setup and all relevant permissions. A stale queue edit must not overwrite another window's change.

- 2026-12-21 (R1-6): COMPOSER-ACCESS-01 and COMPOSER-SEND-01 keep a stale thread from sending with the wrong permissions. COMPOSER-SENT-01 distinguishes an unanswered submission from a refusal so a person does not retry an accepted message blindly. COMPOSER-EFFORT-01 and COMPOSER-ACCESS-01 name their option hooks.

```
+--------------------------------------------------------------+
| (queued follow-ups, COMPOSER-QUEUE-01, above the composer)   |
+--------------------------------------------------------------+
| [log.txt x] [parser.mjs x]                (chips)            |
| Add a test for the offsets|                                  |
| (note line: why Send is off, or what a send answered)        |
| [+] Trebell Native, GPT-5.6 v  Thinking v  Speed v           |
|     Supervised v  This folder        [Context 18%] [ Send ]  |
+--------------------------------------------------------------+
```

## The composer's parts

### COMPOSER-PARTS-01 What the composer holds

- **Milestone:** M1 (This folder), M4 (New worktree, stash, dictation, screenshots and SnapShots, background and multi-model sends).
- **What the person sees:** one card at the foot of the lane (LAYOUT-COMPOSER-01). At its top, the chips of the files the draft holds (COMPOSER-ATTACH-01, COMPOSER-MENTION-01). Under them, the text box (COMPOSER-TEXT-01). Under the text, a note line that shows only when there is something to say: why Send is off, or what the last send answered (COMPOSER-SEND-01, COMPOSER-SENT-01). At the foot, one row: Attach files (+), the model picker, which names the harness and the model ("Trebell Native, GPT-5.6"), Thinking and Speed where the model takes them (COMPOSER-EFFORT-01), the access level (COMPOSER-ACCESS-01), the workspace ("This folder" in a project; nothing in a General chat), the context meter (COMPOSER-CONTEXT-01) and, at the end, Send (COMPOSER-SEND-01), which is Stop while a turn runs and the draft is empty (CONV-STOP-01). Queued follow-ups show just above the card (COMPOSER-QUEUE-01). There is no strip of controls under the card.
- **States:** a thread's composer / a draft's (on the start screen) / a turn running in its thread / a queued follow-up being edited (COMPOSER-QUEUE-01).
- **Data:** the classic's composer and its footer (`Composer`, `ui/src/App.jsx:820-1270`; its pickers, `:1242-1255`; its status line, `:1256`); the workspace modes (`defaultWorkspaceMode`, `src/trebell-state.mjs:28`; the submit's `workspaceMode`, WIRE-SUBMIT-01).
- **Rules:**
  - The footer's controls are the composer's alone: each is reached with Tab in reading order inside the composer's area (LAYOUT-FOCUS-01).
  - In M1 the workspace is the project's own folder, "This folder", which reads as a label and opens nothing; New worktree comes in M4, with its setup card.
  - A control the composer cannot use now shows as off with the reason in its tooltip, never hidden: Thinking for a model with no levels to pick is the exception, as it has nothing to show.
- **Checks:**
  - a. Given a Native thread in project "parser", then the footer reads Attach files, "Trebell Native, GPT-5.6", Thinking, Speed (on a provider that has it), "Supervised", "This folder", the context meter and Send, in that order.
  - b. Given a General chat, then the footer has no workspace.
  - c. Given nothing to say, then the composer has no note line.
- **Test hooks:** `data-tb="layout.composer"` (LAYOUT-COMPOSER-01); `data-tb="composer"`; `data-tb="composer.input"`; `data-tb="composer.note"`; `data-tb="composer.attach"`; `data-tb="composer.model"`; `data-tb="composer.thinking"`; `data-tb="composer.speed"`; `data-tb="composer.access"`; `data-tb="composer.workspace"`; `data-tb="composer.context"`; `data-tb="composer.send"`.
- **Sources:** `ui/src/App.jsx:820-1270`; `src/trebell-state.mjs:28`; LAYOUT-COMPOSER-01; CONV-STOP-01.

## Writing

### COMPOSER-TEXT-01 The text box and its limit

- **Milestone:** M1.
- **What the person sees:** a plain text box with a quiet hint while it is empty: "Type a message, / for commands, @ for files". It grows with the draft (LAYOUT-COMPOSER-01) and keeps line breaks as typed. A draft may hold up to 200,000 characters: past that, Send is off and the note line says how far over it is, and Enter does what the off Send does: nothing.
- **States:** empty / a draft / over the limit.
- **Data:** the classic's limit, 200,000 characters (`MAX_COMPOSER_CHARS`, `ui/src/App.jsx:402`), and the growth of its box between a smallest and a largest height (`ui/src/textarea-size.js`); the text goes to the submit as `draft.text` (WIRE-SUBMIT-01).
- **Rules:**
  - The text box is plain text: no rich text, no styling; what the person typed is what goes.
  - The text is shown in its own direction (`dir="auto"`, M5).
  - A draft over the limit is never cut: the person shortens it or attaches it as a file.
  - Typing draws the composer and nothing else (PERF-P3).
- **Checks:**
  - a. Given a draft of 200,001 characters, then Send is off, the note line says the message is over the limit, and Enter sends nothing and shows no failure.
  - b. Given a draft of three lines, when it is sent, then the message's bubble shows three lines (CONV-MSG-01).
- **Test hooks:** `data-tb="composer.input"`; `data-tb="composer.note"` with `data-tb-kind="too-long"`.
- **Sources:** `ui/src/App.jsx:400-406`; `ui/src/textarea-size.js`; PERF-P3; LEDGER-COMP-16, LEDGER-COMP-163.

### COMPOSER-KEYS-01 The composer's keys

- **Milestone:** M1 (Enter, Shift+Enter, Escape, Tab, the arrow keys in the menus), M4 (Ctrl+Enter for a background send, Ctrl+S to stash).
- **What the person sees:** Enter sends (or, while a turn runs, sends the follow-up, COMPOSER-FOLLOW-01); Shift+Enter starts a new line. A held Enter acts once: only its press sends, picks or completes, and its repeats do nothing. While an input method composes (Japanese, Chinese, Korean and others), Enter ends the composition and never sends. Escape closes the @ or / menu that is open, or ends the edit of a queued follow-up (COMPOSER-QUEUE-01); with nothing of the composer's open, Escape is the window's (KEYS-LAYER-01). In an open menu, ArrowUp and ArrowDown move the highlight, and Enter or Tab picks it. ArrowUp and ArrowDown in the text recall earlier messages (COMPOSER-HISTORY-01). Typing with the keyboard outside any field puts it in the composer, with what was typed (KEYS-TYPE-01).
- **States:** typing / composing (an input method) / a menu open / editing a queued follow-up.
- **Data:** the classic's key handling (`keyDown`, `ui/src/App.jsx:1002-1040`): a held Enter acts once (`:1003-1005`), the menus' keys (`:1006-1020`), Escape ending an edit (`:1021-1022`), Enter sending (`:1023-1031`), Ctrl+Enter's background send (`:1029`); the composition state of the browser's key events (`isComposing`).
- **Rules:**
  - No key sends while an input method composes (PRIN-KEYS-01).
  - Enter sends only what Send would send: while Send is off, Enter does nothing and shows no failure.
  - In M1 Ctrl+Enter does what Enter does; a send that starts its task without opening it comes in M4.
- **Checks:**
  - a. Given a draft, when the person presses Shift+Enter and types more, then the draft has two lines and nothing was sent.
  - b. Given an input method composing "日本", when the person presses Enter to end the composition, then nothing is sent and the draft reads "日本".
  - c. Given a draft, when the person holds Enter for 1 s, then one submit is sent.
  - d. Given the / menu open, when the person presses Escape, then the menu closes and the draft is as it was.
- **Test hooks:** `data-tb="composer.input"`; `data-tb="composer.menu"` (COMPOSER-MENTION-01, COMPOSER-SLASH-01).
- **Sources:** `ui/src/App.jsx:1002-1040`; PRIN-KEYS-01; LEDGER-COMP-6.

### COMPOSER-HISTORY-01 Earlier messages with ArrowUp and ArrowDown

- **Milestone:** M1.
- **What the person sees:** with an empty draft and no files on it, ArrowUp brings back the thread's latest message the person sent, then the one before it at each press; ArrowDown goes forward again, to the empty draft at the end. ArrowUp works only from the draft's first line and ArrowDown only from its last, so the arrows still move inside a message of several lines. A message brought back can be edited and sent as a new message.
- **States:** a draft of the person's own / an earlier message shown (its place in the list).
- **Data:** the thread's messages the person sent, newest first, from the turns the window holds (the `userMessage` items, WIRE-SHAPE-01); the classic's recall (`ui/src/App.jsx:1032-1039`; `trebell:history`, `:3056`).
- **Rules:**
  - The recall reads the thread's own messages, never another thread's.
  - Editing a message brought back makes it the draft: ArrowUp then recalls from the start again only once the draft is empty.
  - Files or chips on the draft turn the recall off, so the arrows never drop them.
- **Checks:**
  - a. Given a thread whose messages were "one", "two" and "three", when the person presses ArrowUp twice in an empty composer, then it reads "two"; ArrowDown twice brings back the empty draft.
  - b. Given a draft with a file attached, then ArrowUp does not change it.
  - c. Given a message of three lines brought back with the caret on its second line, when the person presses ArrowUp, then the caret moves to the first line and the message stays.
- **Test hooks:** `data-tb="composer.input"` with `data-tb-history` (the place in the list, -1 for the person's own draft).
- **Sources:** `ui/src/App.jsx:1032-1039`; LEDGER-COMP-172.

### COMPOSER-DRAFT-01 Drafts, one for each thread

- **Milestone:** M1.
- **What the person sees:** each thread keeps its own draft, with its files and chips, and so does the new draft of the start screen: switching threads shows each one's draft as it was left, and a reload or a restart of the app keeps them. A send goes from the composer it was typed in, to its own thread: a send on its way in one thread never takes another thread's draft or files, and a thread opened while it is on its way has its own composer, free to type and send in. A draft is gone once it is sent, or once the person empties it.
- **States:** empty / a draft kept / sent.
- **Data:** the drafts, kept in the browser under the new UI's own key `trebell-next:drafts`, per thread and per new draft, with their files and chips (WIRE-COEXIST-01); the classic keeps a draft and its files per thread and per new task (LEDGER-COMP-20, LEDGER-COMP-44, LEDGER-COMP-46).
- **Rules:**
  - A draft is the window's own until it is sent (PRIN-THIN-01): it is never sent to the server to be kept.
  - Files attached in one thread show only in that thread's composer; the same file attached in two threads is attached in each.
  - A draft that comes back after a failed send goes to the composer it came from, also when that thread is not shown (WIRE-SUBMIT-04), and waits there.
  - The keys of `trebell-next:drafts` hold no file's contents, only the attached files' paths on the server.
  - New thread never throws away an unsent new draft (LEDGER-COMP-44). Pressed again on the start screen, or in a thread, for the draft's own project, it keeps the draft as it is, with its files and its picks. For another project it opens an empty draft and keeps the first one aside: Restore unsent draft brings it back, in its own project.
  - Save the Home destination (folder and environment, or General chat) with the text and file references. A reload uses the window's session storage. A restart uses the last shared copy. A second window that only selects a different folder does not redirect the writer's saved draft. Never persist temporary access picks with the draft.
  - What was switched for a draft in the right panel (CONNECT-SCOPE-01, M3) is kept with it, goes with its submit, and goes away with it.
- **Checks:**
  - a. Given "Fix A" typed in thread A and "Fix B" in thread B, when the person switches between them and reloads, then each shows its own draft.
  - b. Given a send on its way in thread A, when the person opens thread B, then B's composer is free and its own, and a send from B goes to B.
  - c. Given a file attached in a new draft, when the person opens thread A, then A's composer does not show the file; back on the new draft, it is still there.
  - d. Given two projects with the same path in different environments, restoring the saved draft still sends to its own environment. New thread pressed before the composer loads parks the draft in that same destination.
  - e. Given "A task I have not sent yet" on the start screen, in the project used last, when the person presses New thread again, with its button or with Ctrl+N, then the composer still reads it and has the keyboard.
- **Test hooks:** the e2e suite reads `trebell-next:drafts`; `data-tb="composer.chip"` (COMPOSER-ATTACH-01).
- **Sources:** WIRE-COEXIST-01; LEDGER-COMP-20, LEDGER-COMP-38, LEDGER-COMP-44, LEDGER-COMP-45, LEDGER-COMP-46.

### COMPOSER-PICKS-01 Picks made while Trebell starts or a thread opens

- **Milestone:** M1.
- **What the person sees:** a model, access level or Thinking level the person picks while Trebell is still starting, while the models load or while a thread opens stays picked: what the server or the thread then answers never takes it back. A new draft starts from the last model the person used with that harness, else the project's default, else the model list's own; from M3 it starts from the model `newThread` names when it starts in that harness, else from the last model the person used with that harness, for Trebell Native with that provider, else from the model list's own (PROVIDER-START-01). A thread shows its own model and access level, those its last turn ran with.
- **States:** none of its own.
- **Data:** the last model per harness, kept in the new UI's own key `trebell-next:composer` (the classic's is `trebell-last-model:<harness>`, `ui/src/App.jsx:476`, WIRE-COEXIST-01); the project's and the settings' defaults (`defaultModel`, in whose place `newThread` counts from M3, S3-62, and `defaultPermissionMode`, `src/trebell-state.mjs:26-27`; a project's scoped settings, `GET /api/scoped-settings`); a thread's model and access level, from its last turn (`model`, `permissionProfile`, WIRE-SHAPE-01); the classic keeps the person's picks over late defaults (`pickedModesRef`, `ui/src/App.jsx:2489`).
- **Rules:**
  - A pick of the person's own wins over any default that answers after it.
  - A thread's own model is never replaced by a model list that lands later (LEDGER-THREAD-70), unless the list does not offer it, and then the composer says so (COMPOSER-MODEL-01).
  - A pick for a thread changes what its next message is sent with, and nothing else until then.
- **Checks:**
  - a. Given the models still loading, when the person picks Full access and then the project's default (Supervised) answers, then the composer still reads Full access.
  - b. Given a thread whose last turn ran GPT-5.6 at Auto, when it opens, then the composer reads GPT-5.6 and Auto.
  - c. Given the last model used with Trebell Native was Claude Opus 5, when the person opens a new draft after a reload, then the composer reads Claude Opus 5 where the list offers it.
- **Test hooks:** `data-tb="composer.model"` with `data-tb-model`; `data-tb="composer.access"` with `data-tb-access`.
- **Sources:** `ui/src/App.jsx:476`, `:2379`, `:2489`; WIRE-COEXIST-01; LEDGER-COMP-21, LEDGER-COMP-28, LEDGER-COMP-173, LEDGER-PROJ-18, LEDGER-THREAD-70.

## Files and mentions

### COMPOSER-ATTACH-01 Attaching files

- **Milestone:** M1 (files from the picker, dropped and pasted), M4 (screenshots, SnapShots, folders as paths, files over the limits as paths).
- **What the person sees:** Attach files (+) opens the file picker (the desktop's, or the browser's in a tab); files can also be dropped on the composer, which shows "Drop files to attach them" while they are over it, or pasted. Each file is checked at once: one over its limit (10 MB for an image, 50 MB for any other file) is refused by its name with the limit; a folder is refused by its name, as a folder; a file the browser cannot read is named with why. Each file taken shows as a chip reading "Uploading" until it is in, then its name, with a mark of its kind (image, recording, video, document, other) and a remove button. A draft holds up to 100 files; files past that are left out, and the note line says how many. Files the server cannot keep are named in the note line and leave no chip behind.
- **States:** per file: checking / uploading / attached / refused.
- **Data:** the limits (`MAX_COMPOSER_ATTACHMENTS` 100 and `attachmentSizeError`, `ui/src/App.jsx:393-399`); uploads (`POST /api/attachments/blob`, `src/gui-server.mjs:3724`; the classic's `blobAttachment` and drop, `ui/src/App.jsx:4890`, `:4915`); the desktop's picker (`pickFiles`, `desktop/preload.cjs:22`); a document's extracted text, named by the server (`POST /api/attachments/validate`, `src/gui-server.mjs:3751`); a file's name from its stored path (`attachmentName`, `src/attachment-line.mjs:22`); a video by its extension (`ui/src/composer-state.js`); the files go to the submit as `draft.attachments` (WIRE-SUBMIT-01).
- **Rules:**
  - A file refused never leaves a chip; the files taken with it stay.
  - A remove button takes away only its own chip, once (COMPONENT-PRESS-01): the second click of a double click, or the repeats of a held Enter, never remove the next chip that comes under it. The keyboard goes to the next chip, else the previous, else the text box.
  - Attaching works in a browser tab without the desktop bridge, through the browser's picker.
  - A picture is sent as what it is, by its first bytes: a JPEG saved as `.png` goes as a JPEG to every agent but Trebell Native, whose requests stay as they are.
  - The chips take at most a quarter of the composer's height and scroll inside it, so ten screenshots never push the end of the conversation out of reach (LEDGER-COMP-17).
- **Checks:**
  - a. Given a 12 MB PNG and a 1 MB text file dropped together, then the PNG is refused by its name with the 10 MB limit and the text file attaches.
  - b. Given a folder dropped, then the note line names it as a folder and no chip shows.
  - c. Given two chips, when the person double clicks the first one's remove button, then only the first chip goes, and the keyboard is on the second one's remove button.
  - d. Given 98 files attached, when the person attaches 5 more, then 2 are added and the note line says 3 were left out.
  - e. Given a browser tab with no desktop bridge, when the person attaches a file with the picker, then its chip shows once it is in.
  - f. Given a JPEG named `photo.png`, then each agent that takes pictures gets it as `image/jpeg`, and Trebell Native what it got before.
- **Test hooks:** `data-tb="composer.attach"`; `data-tb="composer.drop"`; `data-tb="composer.chip"` with `data-tb-state="uploading|attaching|attached"` and `data-tb-file-kind="image|audio|video|document|pasted|file"` (`pasted` for a long paste's text file, COMPOSER-PASTE-01); `data-tb="composer.chipRemove"`.
- **Sources:** `ui/src/App.jsx:393-399`, `:4870-4920`; `src/gui-server.mjs:3713-3761`; `src/attachment-line.mjs:22`; LEDGER-COMP-3, LEDGER-COMP-4, LEDGER-COMP-17, LEDGER-COMP-54, LEDGER-COMP-147, LEDGER-COMP-182.

### COMPOSER-PASTE-01 Pasting

- **Milestone:** M1.
- **What the person sees:** pasted files and images attach as files (COMPOSER-ATTACH-01). Pasted text goes into the draft where the caret is, unless it is 32,768 characters or more, or would take the draft past 200,000: then it attaches as a text file, "Pasted text", with its size, and the draft keeps what it had. When that file cannot be made, the text goes into the draft after all, and the note line says it could not be attached.
- **States:** pasted into the draft / attached as a file / kept in the draft after a failure.
- **Data:** the classic's paste (`onPaste`, `ui/src/App.jsx:4898-4913`): files to the upload, long text to `POST /api/attachments/text` (`src/gui-server.mjs:3713`) as `pasted-context.txt`, and back into the draft when that fails; the paste's own threshold, 32,768 characters, a number written in the paste's check itself (`ui/src/App.jsx:4901`), with the draft's limit beside it (`MAX_COMPOSER_CHARS`, `:402`).
- **Rules:**
  - A paste never loses text: it is either in the draft or in the attached file.
- **Checks:**
  - a. Given 40,000 characters pasted, then the draft is unchanged and a chip "Pasted text" shows.
  - b. Given the text route scripted to fail, when 40,000 characters are pasted, then they are in the draft and the note line says they could not be attached.
- **Test hooks:** `data-tb="composer.chip"` with `data-tb-file-kind="pasted"`.
- **Sources:** `ui/src/App.jsx:402`, `:4898-4913`; `src/gui-server.mjs:3713`; LEDGER-COMP-54.

### COMPOSER-MENTION-01 The @ menu

- **Milestone:** M1 (the project's files), M4 (folders and threads).
- **What the person sees:** typing @ in a project's composer opens a menu of the project's files that match the word after the @, best matches first: a file whose name is the word, then names that start with it, then the rest the search finds. ArrowUp and ArrowDown move the highlight, which stays on its file as the menu narrows; Enter, Tab or a click picks the file. The pick puts the file's path after the @ in place of the whole word typed there ("@log" becomes "@src/login.js"), then a space unless a space or the punctuation that ends a word already follows; it keeps what follows the word, and attaches the file: a chip reading "Attaching" shows where the file's chip will be until it is in. The menu then stays shut over that word; it opens again on an edit of the word or another @ word. Escape shuts the menu for the draft as it stands, so Enter then sends the draft as typed; any edit of the draft opens it again. A search that fails, or a file that cannot be attached, says so in the menu with Retry.
- **States:** shut / searching / offering files / no match / attaching a pick / failed.
- **Data:** the project's file search (`GET /api/workspace/search`, `src/gui-server.mjs:3469`) and the import of a picked file (`POST /api/attachments/import`, `:3741`); the classic's rules for the @ word, the pick and the ranking (`ui/src/composer-mentions.js`; the pick's text, `applyFileMention`, `:59-65`) and its menu (`ui/src/App.jsx:1014-1019`, `:1062-1095`); a picked file goes to the submit as a chip, `{type:"mention", path}` (WIRE-SUBMIT-01).
- **Rules:**
  - The @ word is the one at the caret: from the @, also right after an opening bracket or quote, up to a space, the draft's end or the punctuation after it; a path with a space in it is one word. Its query is the part up to the caret.
  - A pick writes the @ and the file's path, each run of spaces in the path as one space, so the message keeps the @ before the file as the classic's does (PRIN-NATIVE-01); from then on that @ word is what names the file in the draft (LEDGER-COMP-143).
  - The menu offers only what the search found for the word as it reads now: never an earlier word's files, never the file just picked for that word, and, for a word that starts with a file already on the draft, only files the whole word names.
  - Letters typed while a picked file attaches stay where they were typed, and the file stays on its word. If the word is erased meanwhile, the attach is dropped and no chip is left.
  - A send pressed while a picked file attaches waits for it and goes with it; Send's tooltip says so (COMPOSER-SEND-01).
  - A held Enter picks once and does not send.
  - A General chat has no files to offer: @ there is plain text.
- **Checks:**
  - a. Given files `src/login.js` and `src/logout.js`, when the person types "@log", then both are offered, `src/login.js` first; Enter attaches it and the draft reads "@src/login.js " (the path after the @, then a space).
  - b. Given "see (@par", when the person picks `src/parser.mjs`, then the draft reads "see (@src/parser.mjs " and the menu is shut; given "(see @log)" with the caret after its "g", a pick of `src/login.js` reads "(see @src/login.js)", the bracket kept right after the path.
  - c. Given the menu open, when the person presses Escape and then Enter, then the draft is sent as typed, with no file.
  - d. Given "@log" and a pick of `src/login.js` still attaching, when the person types "now", then the draft reads "@src/login.js now", and the file attaches.
  - e. Given a pick attaching, when the person sends, then the message waits and goes with the file once it is in.
  - f. Given the search scripted to fail, then the menu says it could not search, with Retry, which searches again.
- **Test hooks:** `data-tb="composer.menu"` with `data-tb-kind="mention"` and `data-tb-state="searching|offering|empty|failed"`; `data-tb="composer.menu.item"` with `data-tb-path` and `aria-selected`; `data-tb="composer.chip"` with `data-tb-state="attaching"`.
- **Sources:** `ui/src/composer-mentions.js`; `ui/src/App.jsx:1014-1019`, `:1062-1095`, `:4840-4855`; `src/gui-server.mjs:3469`, `:3741`; LEDGER-COMP-6 to LEDGER-COMP-15, LEDGER-COMP-53, LEDGER-COMP-140 to LEDGER-COMP-145.

### COMPOSER-SLASH-01 The / menu

- **Milestone:** M1 (Trebell's commands that run in the new UI), M2 (the harness's own commands), M4 (the project's recipes and the commands of the M4 surfaces).
- **What the person sees:** a draft that starts with / opens a menu of commands that can run where the person is, each with what it does:
  - `/compact`: compact the thread's context (a thread is open and its harness can compact; COMPOSER-CONTEXT-01);
  - `/plan`: put the plan request in the draft, "Create a clear execution plan, then carry it out.", followed by what was typed after `/plan`, ready to send;
  - `/model`: Trebell Native's models come from its provider, so it opens the dialog that says Settings are in the classic UI in this version (LAYOUT-MODAL-01). On another harness it opens the composer's model picker, and says it chooses the model; with no model listed it opens the same dialog. From M3 it opens Settings on Trebell Native at its provider's key when none works, else at its provider, and on another harness that lists no model at that harness's row;
  - on a harness with a Plan mode, `/plan` turns that mode on for the next message and keeps what was typed after it;
  - `/palette`: open the command palette (08-palette-and-find);
  - `/new`: open a new draft (SIDEBAR-NEW-01);
  - `/usage`: open Usage (USAGE-WINDOW-01, M3);
  - `/feedback`, on a Codex thread alone: send OpenAI the thread and its logs with the words typed after it. The words stay until they have gone.

  After Trebell's commands come the harness's own, each with what the harness says it does on one line. The thread's own session's list takes the place of the harness's general one as soon as it comes.

  Typing narrows the menu; ArrowUp and ArrowDown move the highlight; Tab or Enter on a partial word completes the command; Enter on a command typed out in full runs it. Escape shuts the menu for the draft as it stands. A command the composer does not know is sent as a message.
- **States:** shut / offering / no command matches.
- **Data:** the classic's commands and their rules (`SLASH_COMMANDS`, `ui/src/App.jsx:765-785`; which apply where, `:1052-1064`; the keys, `:1006-1013`) and what they do (`ui/src/turn-support.js:322-340`); whether the harness can compact (`compaction`, `src/runtime-capabilities.mjs:36`).
- **Rules:**
  - The menu offers only commands that can run here: `/compact` only in an open thread of a harness that compacts.
  - A command typed out in full runs on Enter even while Send waits for a model or the connection; a message would not go then, so a draft that is not a command waits with Send.
  - A held Enter completes or runs once, and its repeats neither run again nor send.
  - A command that runs leaves no message in the thread; `/plan` leaves the plan request in the draft.
  - A command that reaches the server and fails says so in the note line, and the draft is kept.
  - Each name shows once. Where Trebell and the harness both have a command of a name that can run here, Trebell's runs. A harness Trebell cannot compact keeps its own `/compact`, if it lists one.
  - The skills an agent finds for the project, in the person's own folders and in its plugins are commands of the harness's too, by their names. Claude Code, OpenCode, Muse Code and Grok Build list them themselves. Codex is asked for its own (`skills/list`), and gets a message that starts with one as Codex names it, `$triage`, with the skill beside it. For Cursor and Antigravity the server reads the folders their makers name, where their session does not list them. They are read once the person types a slash, for a project on this computer.
  - A harness's command is its own message: picking it completes the word, what follows is its argument, and it goes as typed. Typed out in full, Enter sends it.
  - A command kept in a folder has the folder in its name (`/git/commit`), and runs like any other.
  - A skill that is off for the thread or the draft is not in the menu, and is there again as soon as it is switched on (CONNECT-SKILLS-01, M3).
- **Checks:**
  - a. Given an open Native thread, when the person types "/", then the menu offers `/compact`, `/plan`, `/model`, `/palette`, `/new` and, from M3, `/usage`; on the start screen it offers no `/compact`.
  - b. Given "/pl", when the person presses Enter, then the draft reads "/plan" and nothing runs; Enter again puts "Create a clear execution plan, then carry it out." in the draft.
  - c. Given "/plan add tests", when the person presses Enter, then the draft reads "Create a clear execution plan, then carry it out. add tests".
  - d. Given the models still loading, when the person types "/palette" and presses Enter, then the palette opens.
  - e. Given the menu open, when the person presses Escape and moves the caret with Home and End, then the menu stays shut; typing a letter opens it again.
  - f. Given Claude Code listing `review`, `compact` and `release-notes`, then the menu offers Trebell's commands, then `review` and `release-notes`; "rev" and Enter completes "/review ", and "/review the parser" and Enter sends exactly that.
  - g. Given a Cursor thread, when its session lists `deploy`, then the open menu offers `deploy` in place of the earlier list, and `/compact` runs.
  - h. Given a Codex thread whose project has the skill `triage`, when the person types "/tri" and Enter, then the draft reads "/triage ", and "/triage the last run" reaches Codex as that skill with those words.
  - i. Given an OpenCode 2 thread whose OpenCode lists `git/commit`, then "/git/commit the docs too" and Enter runs that command with "the docs too".
- **Test hooks:** `data-tb="composer.menu"` with `data-tb-kind="command"`; `data-tb="composer.menu.item"` with `data-tb-command`.
- **Sources:** `ui/src/App.jsx:765-785`, `:1006-1013`, `:1046-1064`; `ui/src/turn-support.js:322-340`; LEDGER-COMP-5, LEDGER-COMP-6, LEDGER-COMP-7, LEDGER-COMP-37, LEDGER-COMP-59, LEDGER-COMP-176, LEDGER-COMP-181.

## The pickers

### COMPOSER-MODEL-01 The model picker

- **Milestone:** M1 (Trebell Native's models), M2 (each harness's models and its runtime profiles, the harness chosen in the picker), M3 (the thread's own provider and the other providers with a key, a project's own models, models that need a newer version), M4 (several models at once).
- **What the person sees:** the picker names the harness and the model: "Trebell Native, GPT-5.6". For Trebell Native it opens a list of the models of the provider the thread runs on, for a draft the one it starts on (until M3 the one chosen in Settings), newest first, a model's versions highest first and Anthropic's one entry per model family, with the checked model in view however far down the list it is. Under them stands one closed line for each other provider with a key: a press on it, or ArrowRight, reads and shows that provider's models, and ArrowLeft closes it (PROVIDER-MODELS-01, M3). From M3 a model the maker offers and the installed version of the harness does not know stands last, switched off, with "Needs Codex 0.183.0"; a press on it opens that harness's row in Settings. ArrowUp and ArrowDown move, and Enter or a click picks a model and gives the keyboard back to the text box; Escape closes the list and leaves the keyboard on the picker. Ctrl+Shift+M opens it. When the provider names no default model and nothing was picked, the first send opens the list with the keyboard on the newest model, keeps the draft until a model is picked, and then sends with it; a provider with a default, or with one model, has it picked already. A thread whose model the list no longer offers says so in the note line and asks for a model.
- **States:** a model picked / none picked yet (the provider names no default) / loading / no models / failed to load / open.
- **Data:** the models and the default, `GET /api/models` (`src/gui-server.mjs:3762-3769`), with `defaultModel`, `ready` and `error`; Native's provider (`modelProvider`, `src/trebell-state.mjs:62`); the order and the landing model (`newestModelsFirst` and `landingModel`, `ui/src/model-choice.js:7-21`); a new chat lands on the catalog's default, gpt-6-luna on OpenAI where listed (LEDGER-COMP-156, LEDGER-COMP-157); `modelPicker`, Mod+Shift+M (`ui/src/keybindings.js:43`); the model goes to the submit as `model` with `provider` (WIRE-SUBMIT-01). From M3 the thread's own provider, `modelProvider` in its record; each provider's models, `GET /api/models?harness=native&provider=`, kept for each provider while the page is open; `needsUpdate` (S3-33); and, in a project with models of its own, the list for its `path` and `environmentId` (S3-32).
- **Rules:**
  - Trebell Native and its models come first wherever models are listed (PRIN-NATIVE-01).
  - The list shows every model once.
  - What a harness says of a model (what it is for, what it costs) shows whole under its name, in the harness's words. A model it says nothing of shows its name alone.
  - A pick is the composer's: it changes the next message's model, for this thread or draft.
  - An open thread keeps its own model (COMPOSER-PICKS-01).
  - A model of another provider takes the draft, or the thread with its next message, to that provider, which the submit names, with the Thinking level and speed saved for that model (M3).
  - Where the provider in use has no key or its list could not be read, the picker opens all the same while another provider has a key: it says why under that provider's name, and has the others' lines (M3).
  - A model shows by the name the person gave it (PROVIDER-OWN-01, M3).
  - A model that needs a newer version is never picked by itself and never sent (HARNESS-VERSION-01, M3).
  - When a project's own models could not be read, the harness's common list stands with the reason (HARNESS-MODELS-01, M3).
- **Checks:**
  - a. Given Native on Anthropic, then the list reads Anthropic's models newest first, one entry per family.
  - b. Given a list of 60 models with the 50th checked, when the person opens the picker, then the 50th is in view and highlighted.
  - c. Given a provider with no default model and nothing picked, when the person sends "Hi", then the list opens with the newest model highlighted, nothing is sent, and once the person picks one the message goes with it.
  - d. Given the list open, when the person presses Escape, then it closes and the keyboard is on the picker.
  - e. Given Antigravity describing one of its models, then the open list shows that text under the model's name.
- **Test hooks:** `data-tb="composer.model"` with `data-tb-model` and `aria-expanded`; `data-tb="composer.model.option"` with `data-tb-model` and `aria-checked`, and `data-tb-provider` on one of another provider; `data-tb="composer.model.about"`; `data-tb="composer.model.needs"` with `data-tb-model`; `data-tb="composer.model.provider"` with `data-tb-provider`, `data-tb-state="closed|reading|open|failed"` and `aria-expanded`; `data-tb="composer.model.retry"`.
- **Sources:** `src/gui-server.mjs:3762-3769`; `ui/src/model-choice.js:7-35`; `ui/src/keybindings.js:43`; PRIN-NATIVE-01; LEDGER-COMP-24, LEDGER-COMP-25, LEDGER-COMP-28, LEDGER-COMP-31, LEDGER-COMP-34, LEDGER-COMP-152, LEDGER-COMP-156, LEDGER-COMP-157, LEDGER-COMP-158, LEDGER-THREAD-70.

### COMPOSER-EFFORT-01 Thinking and Speed

- **Milestone:** M1 (Trebell Native's), M2 (each harness's).
- **What the person sees:** Thinking offers Default and then the levels the picked model takes, by their names (for example Low, Medium, High, Extra high and Max). Default sends no level, so the model thinks at its provider's own level, as the line under it says, and with nothing saved for a model, Thinking reads Default. A model Trebell Native was measured with at a level of its own is the exception: with nothing saved it reads that level, marked as its default (GPT-6 Luna reads Max), and it offers no Default, which there would read as that same level and never stay picked. A model with no levels shows no Thinking. Speed offers Standard and Fast on a provider and model that have it, and says in its options what Fast does and that it costs more. Each pick is kept for that model, Thinking apart from Speed, and the next message is sent with them. A saved level the model no longer offers reads, and runs, as the model's default: its measured level, or Default.
- **States:** per picker: Default, nothing saved / the measured level, nothing saved / a level picked / not offered.
- **Data:** the levels a model takes and its default (`supportedReasoningEfforts`, `defaultReasoningEffort` and `reasoningEffortPicker`, `src/model-reasoning-effort.mjs:38-96`); the models measured at a level of their own (`NATIVE_MEASURED_MODELS`, `src/native-configuration.mjs:61-63`), for which `reasoningEffortPicker` gives `defaultOption` false and their level as the one shown (`src/model-reasoning-effort.mjs:93-96`); the classic's picker, which offers "Thinking · Default" first wherever `defaultOption` is not false (`ui/src/App.jsx:1243`); the levels' names as the classic shows them (`codexReasoningEffortLabel`, `src/codex-model-catalog.mjs:41-57`), which the server does not send: the levels are ids, which the shared module works out from the model and its catalog row, and `/api/models` names none of them (`selectedModelsPayload`, `src/gui-server.mjs:2211-2223`); the speeds (`supportedModelServiceTiers`, `src/model-service-tier.mjs:122`; Anthropic's fast mode, `:138`); the picks kept per harness, provider and model in the settings the classic writes, `modelReasoningEfforts` and `modelServiceTiers` (`src/trebell-state.mjs:57-58`; the classic's saves, `ui/src/App.jsx:5273-5286`, where Default clears the model's saved level, `:5276`), which the new UI writes in the same shape (WIRE-COEXIST-02); the picks go to the submit as `thinking` and `speed` (WIRE-SUBMIT-01), Default as `thinking` null.
- **Rules:**
  - Thinking and Speed are kept apart: picking Fast never changes Thinking, and picking Max never changes Speed.
  - Default sends no level (`thinking` null), so the turn runs at the provider's own level, as the classic's Default does (PRIN-NATIVE-01); picking it clears the model's saved level.
  - A model with a measured level shows that level with nothing saved and offers no Default; every other model offers Default first.
  - Claude Code's settings can limit a model's level (`maxEffortLevel`, for all models or one), and a higher one would quietly run at the limit. The levels over it stand in the list with whose settings stop there, "Your organization's Claude Code settings stop at High.", and cannot be picked; one saved before shows and goes as the limit.
  - None on a Claude Code model is an answer without thinking first, for a quick, small question. Only the models that can do that offer it, by Claude Code's documentation: those before Opus 5.5, Sonnet 5.5 and Haiku 5.5, and no Fable model.
  - Ultracode, on Claude Code's models with Extra high, is a switch among the model's own options and no level: Claude Code plans a large task and spreads it over many agents by itself, at whatever level Thinking has.
  - The levels' names are strings of the UI, one for each level Trebell Native has (`composer.thinking.level.*` in `strings.md`), since the server sends their ids only. A level with no string of its own (another harness's, M2) reads as its id comes from the server.
- **Checks:**
  - a. Given GPT-6 Luna on OpenAI and nothing saved for it, then Thinking reads Max, marked as its default, and offers None, Low, Medium, High, Extra high and Max, with no Default; picking Fast keeps Max.
  - b. Given Fast picked, when the person sends, then the submit has `speed` `fast` and `thinking` as picked; after a reload both are still picked.
  - c. Given a model with no levels, then no Thinking picker shows.
  - e. Given Claude Code settings of an organization with `maxEffortLevel` `high` and Max saved for the model, then Thinking reads High, Extra high and Max are off with the reason, and the message goes with High.
  - f. Given a Claude Code thread on Claude Opus 5, when the person picks None and sends, then Claude Code runs the message with its thinking turned off; given High again, then it thinks again, in the same Claude Code. Given Claude Opus 5.5, then None is not offered.
  - g. Given Ultracode turned on for a Claude Code model, then the next message runs with it at the level Thinking has, and turned off, without it.
  - d. Given GPT-5.6 on OpenAI and nothing saved for it, then Thinking reads Default and offers Default, then Low, Medium, High and Extra high, and a send carries `thinking` null; given High picked and then Default, the model's saved level is cleared and the next send carries `thinking` null again.
- **Test hooks:** `data-tb="composer.thinking"` with `data-tb-level` (the level's id, empty for Default); `data-tb="composer.thinking.option"` with `data-tb-level`, `aria-checked` and, over the limit, `aria-disabled`; `data-tb="composer.thinking.why"`; `data-tb="composer.speed"` with `data-tb-speed`; `data-tb="composer.speed.option"` with `data-tb-speed` and `aria-checked`.
- **Sources:** `src/model-reasoning-effort.mjs:38-96`; `src/native-configuration.mjs:61-63`; `src/codex-model-catalog.mjs:41-57`; `src/model-service-tier.mjs:110-144`; `ui/src/App.jsx:1243`, `:5273-5286`; PRIN-NATIVE-01; LEDGER-COMP-29, LEDGER-COMP-32, LEDGER-COMP-33, LEDGER-COMP-153, LEDGER-COMP-154.

### COMPOSER-ACCESS-01 The access level

- **Milestone:** M1.
- **What the person sees:** the access level picker offers Supervised, Auto-accept edits, Auto, Full access and Read only. A new draft starts at the default access level; a thread shows the level its last turn ran at. A pick applies to the thread from its next message on: that turn, and everything its agent asks or does, run at the new level. In Auto-accept edits, Trebell Native writes files without an approval card.
  A level the harness will not run at, because the person's own settings, a project's or an administrator's turn it off, stands in the list with the reason under it and cannot be picked: "Your organization's Codex rules turn Full access off." A thread or a draft on such a level says the reason in the note line, with "Pick another access level to send.", and Send is off until another one is picked.
- **States:** one of the five levels; for each, the harness runs at it, or it does not, and why.
- **Data:** the levels a harness will not run at, for its profile and the thread's folder (`GET /api/access-limits`, `src/access-limits.mjs`). Claude Code's settings turn Full access off (`permissions.disableBypassPermissionsMode`) and Auto (`disableAutoMode`, also under `permissions`); its own SDK reads them from every place Claude Code takes them. An organization's rules for Codex (`configRequirements/read`) list what is allowed: a level is off when the sandbox, the approval policy or the reviewer it needs is not in them (REQUEST-LEVEL-01). The levels and their names (`access.*` in `strings.md`; `permissionModeLabel`, `ui/src/turn-outcome.js:7-11`); the default (`defaultPermissionMode`, `src/trebell-state.mjs:27`); a thread's level, its last turn's `permissionProfile` (WIRE-SHAPE-01), which Native's session takes again at each turn (`src/agent-relay.mjs:2746`); the level goes to the submit as `permissionMode` (WIRE-SUBMIT-01), whose server turns it into the thread's policy with the shared modules (`permissionPreset`, `src/thread-start-params.mjs:24`).
- **Rules:**
  - The level the agent works at is the thread's own, never what a window's composer shows: a thread running in the background keeps its own level whatever another composer picks (PRIN-THIN-01).
  - Auto-accept edits is sent as itself, never turned into Supervised.
  - Some of Claude Code's models have no Auto, and Claude Code then asks for every step. Where it says which have it, Auto's place in the list says so for the others, "Claude Code asks for every step with this model." Auto can be picked and sent all the same.
  - A level is off only where the harness said so. Limits that cannot be read turn nothing off, and a turn that its harness refuses says so itself. The reason names whose settings they are, an administrator's before the person's own.
  - The limits are asked for as a composer shows, and again as the person comes back to the window, since such a setting is changed somewhere else.
  - Only a new draft starts from a default. An existing thread needs its own record or a turn naming its access level. An item or phase alone does not count. If the record names no recognised level, use Supervised, never the global or project default. A local pick still wins for the next send.
- **Checks:**
  - a. Given a Native thread at Supervised, when the person picks Auto-accept edits and sends, then the submit has `permissionMode` `edits`, the turn's meta reads "Auto-accept edits", and a write in that turn shows no approval card.
  - b. Given a thread that last ran at Full access, when it opens, then the picker reads Full access.
  - d. Given a project whose Claude Code settings turn Full access off, then in its threads the picker shows it as off with "This project's Claude Code settings turn Full access off.", a press on it changes nothing, and a thread at Full access sends nothing until another level is picked.
  - f. Given a Claude Code model that Claude Code does not mark as having Auto while it marks another, then the line stands under Auto, and Send stays as it was; given a Claude Code that marks none, then no line shows.
  - e. Given the setting taken away in an editor, when the person comes back to the window, then the note goes and Send is on.
  - c. Given a cached Full access thread whose latest turn now says Read only, on reconnect Enter sends nothing until the resume and the new history have arrived. The next submit uses Read only unless the person picked another level.
- **Test hooks:** `data-tb="composer.access"` with `data-tb-access="supervised|edits|auto|full|read-only"`; `data-tb="composer.access.option"` with `data-tb-access`, `aria-checked` and, for a level that is off, `aria-disabled`; `data-tb="composer.access.why"` for its reason; `data-tb="composer.note"` with `data-tb-kind="level-off"`.
- **Sources:** `ui/src/App.jsx:1242`; `ui/src/turn-outcome.js:7-11`; `src/access-limits.mjs`; `ui-next/src/app/access-limits.ts`; `src/agent-relay.mjs:2746`; `src/thread-start-params.mjs:24`; LEDGER-COMP-22, LEDGER-COMP-30, LEDGER-COMP-150.

## Every harness

### COMPOSER-HARNESS-01 A composer in each harness

- **Milestone:** M2.
- **What the person sees:** a thread of Codex, Claude Code, Cursor, Grok Build, OpenCode, Antigravity or Muse Code has the same composer as a Trebell Native one, there as soon as the thread opens: the text box, files, the queue, Send and Stop. The model picker names the harness and the model ("Claude Code, Opus 5"). Beside it show only the choices that harness and model have: Thinking, Speed, the model's own options (Cursor's context size), Mode (Default or Plan, where the harness has a Plan mode) and Agent (Default or one of the agents the harness lists).
- **States:** as COMPOSER-PARTS-01's; the harness's models loading, failed to load (with the server's reason and Configure) or empty.
- **Data:** the harness's models, agents and commands, `GET /api/models?harness=&profile=` (WIRE-COEXIST-02), with what the thread's session lists over them (`thread/providerMetadata/updated`); a list that changed, `agentRuntime/models/updated`; what each harness can do (`src/runtime-capabilities.mjs`); the thread's mode and agent, its record's `settings.collaborationMode` and `agent`; the submit's `harness`, `modelOptions`, `collaborationMode`, `providerAgent` and `startupProgress` (WIRE-SUBMIT-01).
- **Rules:**
  - Opening a thread, reading its lists and typing start no session and send no message.
  - The list read is the thread's own profile's, asked for once that profile is known, kept for the page, and read again after 5 minutes or when the harness says it changed. A list that comes late keeps the model shown and the draft, and one that cannot be read again leaves the one in use.
  - Mode and Agent are the thread's own until the person picks (COMPOSER-PICKS-01). An agent the harness no longer lists is shown and sent as Default.
  - Thinking, Speed and options are kept for each harness and model apart: a pick for a Cursor model never changes a Native model of the same name.
  - What the app's default harness is, does or fails to do changes nothing here (PRIN-NATIVE-01).
  - A model, level or speed picked while a turn of Codex or Claude Code runs goes to that turn too, from its next step on. The composer says whether the turn took it or the next message will.
  - Another model, level or speed never costs a Claude Code thread its background work: the Claude Code that runs is told, and only one too old for that is started again, which it says it will not do while such work runs (WIRE-CLAUDE-01).
  - Codex keeps a thread's level and speed itself (WIRE-CODEX-03). An open Codex thread shows its own while the composer is on its model, and a pick changes the thread's as well as the one saved for the model. On another model the saved picks show. Codex's speeds have the names Codex gives them. The speed of the person's own Codex settings shows until one is picked and is never sent; Standard, once picked, is.
- **Checks:**
  - a. Given Codex as the app's default, for each of the seven harnesses: when its thread opens, then its composer has the keyboard and names its model, its profile's list is asked for once, and a message goes as one submit with that harness, no provider and the thread's own access level.
  - b. Given a Claude Code thread last sent in Plan mode with the agent `reviewer`, then after a reload both show, and the next message goes with them.
  - c. Given Antigravity listing a stand-in model until its first session, when its real list comes, then the open composer shows the thread's model again and keeps the draft.
  - d. Given a dropped connection, then the draft and the keyboard stay, and Send works again once the new socket grants the harness; without the grant the thread is open for reading.
  - e. Given a Codex thread that last ran at High and Fast, then its composer shows both and the next message names High; given Default picked, then the thread goes on at its model's own level.
  - f. Given a Claude Code turn that runs a command, when the person picks another model, then the running Claude Code is told, the note line says "Claude Code goes on with it from its next step.", the turn says "From here on Claude Code works with Claude Sonnet 5." and its line names that model; given a level picked meanwhile, then the line says "Claude Code has it, and uses it with your next message at the latest."; given one picked at rest, then nothing is sent until the next message.
- **Test hooks:** `data-tb="composer.mode"`, `data-tb="composer.agent"`, `data-tb="composer.modelOption"` with `data-tb-option`.
- **Sources:** `ui/src/harness-turn-options.js`; `ui/src/App.jsx:1242-1255`; `src/turn-start-params.mjs`; PRIN-NATIVE-01; LEDGER-COMP-63, LEDGER-COMP-70, LEDGER-COMP-75, LEDGER-COMP-78, LEDGER-COMP-82, LEDGER-COMP-90, LEDGER-COMP-121, LEDGER-COMP-126.

### COMPOSER-HARNESS-02 Where a new thread runs

- **Milestone:** M2, M3 (harnesses that are switched off, the start set in Settings, the second choice).
- **What the person sees:** the start screen names the harness the new thread will run in, beside its project: "Harness Trebell Native". It opens a list of Trebell Native first, then each harness that is switched on for this project and has a profile that is turned on (HARNESS-USE-01), those the person added last and by name; a harness with several profiles has one entry for each, named under it, with its colour's mark, and reads "Claude Code, Work" once picked. A pick keeps the text, the files and the access level, and the composer's models, mode and agent become the picked harness's. The next new thread starts from the last pick, unless “New threads start with” in Settings names a harness (PROVIDER-START-01). While the plan it would use is used up, it starts on the second choice and says so (PROVIDER-FALLBACK-01).
- **States:** Trebell Native / another harness / one of its profiles / off while the message is on its way.
- **Data:** `GET /api/harnesses` (WIRE-COEXIST-02); the last pick, `lastStart` in `trebell-next:composer` (WIRE-COEXIST-01); the app's default harness (`agentRuntime` in `/api/bootstrap`); the submit's `harness` and `profile` (WIRE-SUBMIT-01); `newThread` and `planFallback` (S3-62), the first as it counts in the draft's project (`GET /api/scoped-settings`); `usedUp` on each profile of `GET /api/harnesses`.
- **Rules:**
  - Without a pick, a draft starts in the harness `newThread` names (M3), else where the last one was picked in this browser, else in the app's default harness, else in Trebell Native, each only while it is offered in the draft's project. Codex counts as the default once the first run is done: every fresh install names it, chosen or not (PRIN-NATIVE-01).
  - Picking one changes neither the app's default nor any other thread, and starts nothing. A harness that cannot run says why in the note line, with the draft kept.
  - A model, mode or agent picked for one harness is not carried to another.
- **Checks:**
  - a. Given Claude Code with the profiles Personal and Work, when the person picks Work and sends, then one submit names `claude` and that profile, and a reload starts the next draft in Claude Code, Work.
  - b. Given OpenCode as the app's default and no earlier pick, then the first draft starts in OpenCode.
  - c. Given Muse Code not installed, when the person picks it, then the note line reads "Muse Code is not ready. Muse Code is not on this computer." with the way to its row (until M3 the server's reason), Send is off and the text stays.
  - d. Given Codex as the app's default and no earlier pick, then the first draft starts in Trebell Native until the first run is done, and in Codex from then on.
  - e. Given `newThread` at Claude Code for the project "parser" and Codex picked last in this browser, then a draft in parser starts in Claude Code and one in another project in Codex.
- **Test hooks:** `data-tb="start.harnessPicker"` with `data-tb-harness`; `data-tb="start.harness"` with `data-tb-harness` and `data-tb-profile`; `data-tb="harness.colour"` in both.
- **Sources:** `src/harness-profile.mjs`; LAYOUT-START-01; LEDGER-COMP-62, LEDGER-COMP-63.

### COMPOSER-HARNESS-03 The profile a thread goes on with

- **Milestone:** M2 (Claude Code, the picker named Account), M3 (named Profile, with Codex and the colours).
- **What the person sees:** a Codex or Claude Code thread whose profile shares its folder with another one shows a Profile picker with both, each with its colour's mark and what it runs on. Picking the other goes on with the same thread in that profile, on its account, from its next message. If that profile cannot be used, the note line says why and the thread stays as it was.
- **States:** one profile (no picker) / several / checking the picked one / off while a turn runs.
- **Data:** the profiles that can take a thread over (`continues` in `GET /api/harnesses`); `thread/runtimeInstance/set`, which checks the picked one, and `thread/runtimeInstance/updated`.
- **Rules:**
  - Only a press on a profile switches it, never a refusal, a sign-out or a turned-off profile.
  - What Claude Code still does in the background ends with the switch, so the person is asked first: "Claude Code still runs npm run dev in the background. Switching to Work ends it.", with "Keep it running", which has the keyboard, and "Switch and end it". The classic has no question for it: it is refused with the same words, and picking the profile again, once a second has passed, is the yes.
  - A profile with a folder of its own is not offered, since it does not have the conversation.
  - For Codex the shared folder is the settings folder: each profile keeps a sign-in folder of its own (HARNESS-PROFILE-01).
- **Checks:**
  - a. Given Personal and Work on one folder and Client on its own, then the picker offers Personal and Work; when Work is signed out, picking it says so and keeps Personal and the draft.
  - c. Given a Claude Code thread with `npm run dev` still running in the background, when the person picks another profile, then nothing is switched until they say so; Escape or "Keep it running" leaves the thread, its work and its profile as they were.
  - b. Given two Codex profiles that share chats, when the person picks the other in an open thread, then its next message goes to the other account and its model list is that account's.
- **Test hooks:** `data-tb="composer.profile"` with `data-tb-profile`; `data-tb="dialog.endsWork"`; `data-tb="harness.colour"`.
- **Sources:** `src/agent-relay.mjs` (`thread/runtimeInstance/set`); LEDGER-COMP-91.

## Sending

### COMPOSER-SEND-01 Send, and why it is off

- **Milestone:** M1.
- **What the person sees:** Send sends the draft as one submit (WIRE-SUBMIT-01). It is off, with the reason in its tooltip and, where it helps, in the note line, while:
  - the connection to Trebell's server is not ready: the button reads "Connecting" (LAYOUT-LOADING-01), its tooltip "Connecting to Trebell's server";
  - a send from this composer is on its way and its turn has not started ("A message is being sent");
  - the draft is empty and holds no file;
  - the draft is over the limit (COMPOSER-TEXT-01);
  - files are still uploading ("Waiting for the attached files to upload");
  - for a Native thread, the setup of its provider (from M3 the one the thread runs on) is being checked, or its check failed. Retry checks again. A thread of another harness never waits for it;
  - the thread is opening ("Opening the thread"), or its read failed ("Could not open this thread." and Retry);
  - the models are loading ("Loading the models"), or there is none to use: the list is empty or failed to load, said with the server's reason and Configure, which opens LAYOUT-MODAL-01's dialog in M1 and M2, and from M3 Settings at the key of the provider the thread runs on, or at the harness's row. For a provider without a key the reason then reads "Anthropic has no API key." (`models.noKey`).

  With nothing typed or attached the button is Continue behind a turn that was stopped or failed (COMPOSER-CONTINUE-01), and Carry it out behind one that ended with a plan the agent proposes (CONV-PROPOSAL-01).

  A send pressed while a file picked from the @ menu attaches, or while the models load, is not lost: the button reads "Waiting", its tooltip says for what ("Sends once the models are loaded"), and the message goes by itself, once. A change of the text, the files or the destination ends the wait. While the settings, or a project's own, are not read, a press does nothing: what the message would go with is not known. A command typed out in full runs whatever Send waits for (COMPOSER-SLASH-01).
- **States:** ready / off (with its reason) / waiting for an attaching file or for the models / sending (until the submission's turn starts).
- **Data:** the socket's state (WIRE-SOCKET-01); the models' answer (`ready`, `error`, COMPOSER-MODEL-01); the classic's reasons, in Send's title and the status line (`ui/src/App.jsx:1184-1200`, `:1256`); the submission and its events (WIRE-SUBMIT-01, WIRE-SUBMIT-02).
- **Rules:**
  - One press sends one submit; a double click, a second press while it is on its way, or a held Enter sends nothing more. If the button changes action while a pointer or Space is down, release it without acting. In particular, Stop cannot become Send after a refusal, a Stop cannot interrupt the next turn, and Queue cannot become an ordinary send.
  - A send never falls back to another way of sending: the submit is the only one (the classic's direct sends are not carried over).
  - A send while the connection is down is not lost: Send is off and the draft stays until the connection is back.
  - A socket handshake alone does not refresh permissions. Send, Queue and Steer wait for a known harness and the thread's own access (COMPOSER-ACCESS-01), including the resume and newest history after a reconnect. Keep the draft while they wait. A new Send also waits for the first settings read for Thinking and Speed. These waits do not block a Stop with a confirmed target.
  - A second thread's own resume cannot release a send while the reconnect still holds its newer permission frames. If a selection or refresh fails, keep the draft. A rejected model catalog cannot authorise a send merely because a model id matches.
  - A message to another harness uses the thread's own access, its own profile's models, and only the levels and options the picked model offers. The working mode is a pick, not text added to the message. Never send a Native provider or apply the last Native picks to another harness's model. A changed owner or send grant cannot redirect a pending press. Keep the local draft when delivery is refused.
  - On reconnect, never retry an unanswered submit on a socket that no longer grants its harness.
  - Send's reason is in its tooltip and in its name for a screen reader.
- **Checks:**
  - a. Given the socket not yet ready, then Send is off and its tooltip reads "Connecting to Trebell's server"; once it is ready and the reads have succeeded, Send is on for a valid draft.
  - b. Given a file uploading, then Send is off with "Waiting for the attached files to upload"; once it is in, Send is on.
  - c. Given `/api/models` answering 503 with an error, then Send is off, and the note line gives the server's reason with Configure.
  - d. Given a draft, when the person double clicks Send, then one `trebell/turn/submit` is sent.
  - e. Given a failed thread read, Retry reads the same thread. No message leaves while it retries. If the harness is not yet known, read its record first without starting a harness.
  - f. Given a thread of Codex whose models are still being read, when the person types "Hi" and presses Enter, then the button reads "Waiting", and once the models are there the message goes, once; given the text changed while it waited, then it goes with the next press.
- **Test hooks:** `data-tb="composer.send"` with `data-tb-state="ready|off|waiting|sending"` and `data-tb-reason` (connecting, sending, empty, too-long, uploading, checking, unconfirmed, opening, open-failed, models-loading, no-models); `data-tb="composer.configure"`; `data-tb="composer.note"` with `data-tb-kind="open-failed"` and `data-tb="composer.retry"`.
- **Sources:** `ui/src/App.jsx:1184-1200`, `:1256`; WIRE-SUBMIT-01; LEDGER-COMP-16, LEDGER-COMP-36, LEDGER-COMP-57, LEDGER-COMP-174, LEDGER-COMP-180, LEDGER-REC-1.

### COMPOSER-SENT-01 After a send

- **Milestone:** M1.
- **What the person sees:** the draft leaves the composer the moment the person sends, and the message shows in the conversation (CONV-MSG-01). The keyboard is back in the text box once the send has gone, unless the person put it somewhere else meanwhile (a field, the palette). Whatever the person types, pastes or attaches while the send is on its way stays in the composer as the next message. A send that fails before its turn starts gives its draft back: the message leaves the conversation, the draft comes back in front of anything typed since, and the note line says it was not sent, with the server's reason; attached files that are gone are named there, and their chips come off so the next send goes. A send that fails in a thread the person has left leaves the thread shown alone, and its draft goes back to its own thread's composer.
- **States:** sent / on its way / failed (the draft back, with the reason) / unanswered (the draft back, the turn may still start).
- **Data:** the submission's end, `trebell/submission/failed` with `reason`, `error` (`error.files` naming gone files) and `draft` (WIRE-SUBMIT-04), and a read after a reconnect (WIRE-SUBMIT-05); the classic puts the draft back and takes the bubble away (`ui/src/App.jsx:4483-4495`).
- **Rules:**
  - A draft that comes back is put before the text typed since, never in place of it, with its files and chips.
  - The draft goes back to the composer it came from (WIRE-SUBMIT-04), the start screen's for a new thread that was never made.
  - A file named in `error.files` loses its chip; the files that were not named keep theirs.
  - A submit that still has no answer after its one resend is `unanswered`, not refused. Keep the message in the conversation, free the composer and return the draft with `composer.sendUnknown`. Do not send it a third time. If the turn is already present, do not give its draft back.
- **Checks:**
  - a. Given a send, when the person types "and the docs" while it is on its way, then once the turn starts the composer holds "and the docs".
  - b. Given a send that fails with `files-missing` naming `log.txt`, then the bubble leaves, the draft is back with its other files, `log.txt`'s chip is gone, and the note line gives the server's message; the next Send goes.
  - c. Given a send from thread A that fails while thread B shows, then B's composer is unchanged and A's composer holds the draft when A opens.
  - d. Given a send pressed with Enter, or with a press on Send, then the text box has the keyboard once the send has gone; given the palette opened meanwhile, the keyboard stays in the palette.
  - e. Given Stop during the first checkpoint after thread creation, show the centred draft in that same thread. Retry sends to its existing id, not to a new thread (LAYOUT-EMPTY-01 c).
- **Test hooks:** `data-tb="composer.note"` with `data-tb-kind="not-sent|unanswered"`; `data-tb="turn.item"` with `data-tb-kind="userMessage"` (CONV-MSG-01).
- **Sources:** `ui/src/App.jsx:4483-4495`; WIRE-SUBMIT-04; WIRE-SUBMIT-05; CONV-MSG-01; LEDGER-COMP-1, LEDGER-COMP-18, LEDGER-COMP-19, LEDGER-COMP-23, LEDGER-COMP-47, LEDGER-COMP-55, LEDGER-COMP-136.

## While a turn runs

### COMPOSER-FOLLOW-01 A follow-up while a turn runs

- **Milestone:** M1 (Trebell Native's follow-ups, queued or steered), M2 (every harness's, S2-5).
- **What the person sees:** while the thread's turn runs, a draft goes as a follow-up. By the setting for messages sent during a turn, the button reads "Queue" (the follow-up waits and starts as a turn of its own once this one completes, COMPOSER-QUEUE-01) or "Steer" (it goes into the running turn at once, where it shows inside the turn, CONV-MSG-01). Enter does what the button says. With the draft empty, the button is Stop (CONV-STOP-01). While a send of this composer is on its way and its turn has not started, a draft waits in the composer: Send is off, its tooltip saying a message is being sent (COMPOSER-SEND-01), and once the turn has started the button reads Queue or Steer. A follow-up's files go with it and show under its message. A follow-up that cannot be queued or steered comes back to the composer, with its files, in front of what was typed since, and the note line says why.
- **States:** queue / steer / on its way / refused (the draft back).
- **Data:** the setting `followUpMode`, `queue` by default (`src/trebell-state.mjs:23`), which the classic reads to pick between steering and queueing (`ui/src/App.jsx:1119`); the submit's `followUp` and its `queue` and `steer` steps (WIRE-SUBMIT-01, WIRE-SUBMIT-02), and its refusals, `cannot-steer` and `steer-refused` (WIRE-SUBMIT-04); whether the harness can steer (`steering`, `src/runtime-capabilities.mjs:36`).
- **Rules:**
  - The button's word says what Enter will do; it changes with the setting, the draft and the turn's state, never while a press is on its way.
  - A follow-up is one submit with `followUp`; nothing else is sent for it.
  - A follow-up can go before the harness's models are read. It names the model the composer shows all the same: the thread's own, or the one picked.
  - A harness that cannot take a message into its running turn (Cursor) queues it, whatever the setting says, and the button reads "Queue". Where only the program that runs cannot (the Antigravity server before Google's own program), the button reads "Steer" and the server queues the message.
  - A message sent into a turn never ends what the turn waits on. Claude Code and OpenCode 2 move a running command or subagent to the background and read the message at once; the command goes on as background work, whose step runs until it is done.
  - A message sent into a turn that has just completed goes next by itself: it starts the thread's next turn, or waits in the queue when another turn runs by then. One the agent did take in as its turn came to its end stands in that turn, which ends after it. When the person stopped that turn, or it failed, nothing starts by itself, as with the queue: the message comes back to the composer with the reason, and the next press sends it as a new message.
  - A message that starts with a command of the agent's own runs as a turn of its own, so during a turn it is queued, whatever the setting says, and the button reads "Queue". Its Send now is off while the turn runs and says why.
- **Checks:**
  - a. Given a running Native turn and `followUpMode` `queue`, when the person types "Then run the tests", then the button reads "Queue"; Enter sends a submit with `followUp` `queue`, and the follow-up shows in the queue.
  - b. Given `followUpMode` `steer`, then the button reads "Steer", and Enter sends `followUp` `steer`; the message shows inside the running turn.
  - c. Given a message sent into a turn that completes at that moment, then it starts the next turn, once, and nothing comes back; given one the agent took in at that moment, then the turn's end holds it; given a turn the person stopped or that failed at that moment, then the draft is back, in front of what was typed since, with the reason in the note line.
  - d. Given a follow-up with a file, when it is steered in, then the file is named under its message.
  - e. Given `followUpMode` `steer` and a running turn, then a Claude Code, OpenCode, Muse Code, Grok Build or Antigravity draft reads "Steer", and a Cursor one "Queue".
  - g. Given a Claude Code turn that waits on `npm test`, when "Use tabs" is sent into it, then `npm test` goes on in the background and Claude reads "Use tabs" at once; the same of an OpenCode 2 turn.
  - h. Given a window that opens on a running Codex turn and Codex's models still on their way, when "Then the docs" is queued, then the submit names the thread's own model, and the message starts the next turn on it.
  - f. Given `followUpMode` `steer`, a running Claude Code turn and Claude's command "/review", then "/review the parser" reads "Queue" and is queued, "Look at /review" reads "Steer", and the queued command's Send now is off with "/review runs as a turn of its own, once this one ends."
- **Test hooks:** `data-tb="composer.send"` with `data-tb-mode="send|queue|steer"`.
- **Sources:** `ui/src/App.jsx:1119`, `:4577`; `src/trebell-state.mjs:23`; WIRE-SUBMIT-01; WIRE-SUBMIT-04; CONV-STOP-01; LEDGER-COMP-2, LEDGER-COMP-41, LEDGER-COMP-49, LEDGER-COMP-50.

### COMPOSER-CONTINUE-01 Carrying a stopped turn on

- **Milestone:** M2.
- **What the person sees:** once a turn was stopped or failed, a usage limit's end included, the empty composer's button reads "Continue". A press carries that turn on from where it stopped: the agent goes on, no message is added to the thread, and the thread keeps its model and access level. With anything typed or attached the button is Send again.
- **States:** offered / pressed ("Continuing", off) / refused (the note line says why, and the button is back).
- **Data:** `trebell/turn/continue` (WIRE-CONTINUE-01); the thread's last turn in the store.
- **Rules:**
  - Only the thread's last turn can go on, with no message of the person's on its way behind it. A turn read from another app's history, and one that was only a compaction, offer nothing.
  - Enter in the empty text box does nothing: only the button starts work.
  - A press counts once. The keyboard goes to the text box, and the button is Stop once the turn runs.
  - A turn that goes on and fails again says why at its end, and can be carried on once more.
- **Checks:**
  - a. Given a turn the person stopped, when they press Continue, then the turn goes on, the thread shows the same messages as before, and what the agent had written stays above what it writes now.
  - b. Given the same, when they type, then the button reads Send; with the text gone it reads Continue.
  - c. Given a Continue the server refuses, then the note line says "The turn could not go on." with the reason.
- **Test hooks:** `data-tb="turn.continue"` with `data-tb-state="offered|pressed"`.
- **Sources:** `src/agent-relay.mjs` (`carryOn`), `src/restart-continuation.mjs`; WIRE-CONTINUE-01; CONV-STOP-01; CONV-LIMIT-01.

### COMPOSER-QUEUE-01 The queued follow-ups

- **Milestone:** M1 (Trebell Native's queue), M2 (one queue for every harness, S2-5).
- **What the person sees:** follow-ups waiting in the thread's queue show just above the composer, oldest first, each on one line with its text, its files' count, and Send now, Edit and Remove; Move up and Move down in its menu put it before or after its neighbour. Send now steers it into the running turn, or, when no turn runs, starts it as a turn of its own. Ctrl+Shift+Enter does Send now for the oldest. Edit puts the follow-up's text and files in the composer, which reads "Editing a queued message" with Save and Cancel; the draft the composer held waits and comes back once the edit ends; Escape or Cancel ends the edit with the follow-up unchanged; while one follow-up is edited, the others' Edit is off. Once a turn was stopped or failed, the list says the follow-ups wait for the person: nothing starts by itself until the person sends one now, or a later turn completes. A follow-up on its way (sent now, or starting) reads "Sending", with its buttons off, until it has gone or failed. Queued follow-ups are the thread's on the server, so a follow-up queued in the classic UI shows here, and each starts once.
- **States:** per follow-up: waiting / being edited / on its way; the list: following the running turn / waiting for the person (after a Stop or a failure).
- **Data:** Native's queue on the server: listed with `thread/queue/list` when the thread opens and on `thread/queue/changed`, edited with `thread/queue/update`, removed with `thread/queue/delete`, reordered with `thread/queue/reorder`, started with `thread/queue/start` (`src/agent-relay.mjs:2629-2672`; WW-QUEUE-23); Send now while the turn runs: `thread/queue/delete` then `turn/steer`, the follow-up put back with `thread/queue/add` when the steer fails (WW-QUEUE-19; the classic's `sendQueuedNow`, `ui/src/turn-support.js:677-714`); the server starts the first follow-up once a turn completes, and holds the queue after a stopped or failed turn (WIRE-SUBMIT-01; WIRE-COEXIST-03); `steerQueued`, Ctrl+Shift+Enter (`ui/src/keybindings.js:39`); a file check before Send now (`POST /api/attachments/validate`, `src/gui-server.mjs:3751`).
- **Rules:**
  - The list is the server's queue as it last read it; the new UI keeps no queue of its own and never reads or writes the classic window's own queue (WIRE-COEXIST-03).
  - Each button takes a press of its own and acts once (COMPONENT-PRESS-01): a double click or a held Enter on Remove removes only the follow-up it was aimed at.
  - Send now checks the follow-up's files first: a file that is gone is taken off the follow-up (`thread/queue/update`) and named in the note line, and nothing is sent.
  - A follow-up the server cannot start by itself (its image is gone, its thread has no model) stays in its place and says why under its line, in the server's words (WIRE-COEXIST-03). The list then waits for the person, as after a Stop: Send now or an edit tries it again, and so does the end of another turn. The follow-ups behind it wait too.
  - The set-aside draft comes back after an edit with its text, files and chips, once each.
  - If another window changed, sent or removed the message being edited, offer Keep as draft instead of overwriting the queue. Refuse a stale press and read the list again. A missing last attachment never leaves a blank message to start.
  - The queue is the server's for every harness. A queued message keeps the model, access level, mode and options it was queued with, and starts with them by itself once the turn completes.
  - A message the server could not start stays queued. The list says that it was not sent and why, in the harness's words, in every window and after a reload, until it starts, is edited or is removed; it waits for the person then.
  - A note about one queued message goes when that message leaves the queue.
  - Send now is off while a turn runs that cannot take a message in, and its tooltip says so. A message the harness cannot take now, since it was queued at an access level the running host does not have (Muse Code writing its report), stays queued and says so in the harness's words.
- **Checks:**
  - a. Given two follow-ups queued behind a running turn, when the turn completes, then the first starts as a turn of its own, once, and leaves the list.
  - b. Given a follow-up queued, when the person presses Send now while the turn runs, then it leaves the queue and shows inside the running turn.
  - c. Given the turn stopped with two follow-ups queued, then the list says they wait for the person and no turn starts; Send now starts the first, once.
  - d. Given "Fix A" in the composer, when the person edits a follow-up, changes it and presses Escape, then the follow-up is unchanged and the composer holds "Fix A" again.
  - e. Given a double click on the first follow-up's Remove, then only the first is removed.
  - f. Given a follow-up whose file was deleted, when the person presses Send now, then nothing is sent, the file is taken off the follow-up and the note line names it.
  - g. Given a follow-up queued in a classic window, then it shows in the new UI's list, and it starts once when the turn completes.
  - h. Given a follow-up queued at Supervised behind a Muse Code report running at Full access, when the person presses Send now, then nothing reaches that host, the follow-up stays queued with the reason, and it runs at Supervised once the report ends, the reason gone with it.
  - i. Given a follow-up whose harness cannot start its new session, when the server starts it, then it stays queued, the list reads "Not sent." with the harness's reason, also after a reload, and nothing shows on the turn before; Send now starts it once the harness can.
  - j. Given a follow-up queued with a screenshot that is deleted before the running turn completes, when it completes, then the follow-up stays first and reads "Not sent." with why, also after a reload, no turn starts, and Send now names the file, takes it off and sends nothing; pressed again, the follow-up goes.
- **Test hooks:** `data-tb="queue"` with `data-tb-state="following|waiting"`; `data-tb="queue.item"` with `data-tb-queue-id` and `data-tb-state="waiting|editing|sending"`; `data-tb="queue.sendNow"`, `data-tb="queue.edit"`, `data-tb="queue.remove"`, `data-tb="queue.menu"`, `data-tb="queue.up"`, `data-tb="queue.down"`, `data-tb="queue.save"`; `data-tb="composer.editing"`.
- **Sources:** `src/agent-relay.mjs:2629-2672`; `ui/src/turn-support.js:677-714`; `ui/src/keybindings.js:39`; WIRE-SUBMIT-01; WIRE-COEXIST-03; WW-QUEUE-19, WW-QUEUE-23; LEDGER-COMP-35, LEDGER-COMP-39, LEDGER-COMP-40, LEDGER-COMP-43, LEDGER-COMP-48, LEDGER-COMP-51, LEDGER-COMP-58, LEDGER-COMP-146, LEDGER-COMP-159, LEDGER-COMP-160, LEDGER-COMP-165, LEDGER-CONV-199.

### COMPOSER-CONTEXT-01 The context meter and Compact

- **Milestone:** M1 (Trebell Native's reading, updated after each model call), M2 (every harness's), M3 (its cost, with Usage).
- **What the person sees:** the meter reads how full the model's context window is, as a share: "18%". Its tooltip gives the tokens the last model call read against the window ("49.1k of 272k tokens") and the turn's total so far. From M3 two lines more say what they cost, each only while it is known: "This turn cost about $0.42" and "This thread cost about $3.10 so far". It moves after each model call while a turn runs. Pressing it, or `/compact`, compacts the thread: the conversation shows the compaction divider (CONV-COMPACT-01), and a second press while it runs does nothing. A thread with no reading yet shows the meter empty, with no share.
- **States:** no reading / a reading / compacting.
- **Data:** `thread/tokenUsage/updated` with `tokenUsage` `{total, last, modelContextWindow, cost}` (`src/agent-relay.mjs:2185-2200`), sent after each model call to windows with `phases` on (WIRE-USAGE-01); Native's reading is its last answered request, not the turn's sum (LEDGER-COMP-155); a compaction, `thread/compact/start` (`src/agent-relay.mjs:2902`); whether the harness can compact (`compaction`, `src/runtime-capabilities.mjs:36`); `cost` beside `tokenUsage` (S3-79, WIRE-USAGE-01).
- **Rules:**
  - The share is the last call's input (`last.inputTokens`) over `modelContextWindow`, read by PRIN-VOICE-02; with no window known, the meter shows the tokens alone.
  - A thread opened again, or after a reload, shows its newest reading at once, that of a turn still running included (WIRE-USAGE-01).
  - A reading belongs to its thread: another thread's frames never move this thread's meter, and readings that came while the page was hidden show when it is visible again.
  - Compact sends one request however it is pressed (COMPONENT-PRESS-01).
  - A cost the harness named has no "about", one below a cent reads "under $0.01", and a thread with a turn that has no price "This thread cost at least $3.10 so far" (M3). A cost of nothing says nothing, and neither does a thread below a cent beside a turn that has no price.
  - A price that is saved or taken back in Settings, and records that are cleared or go with age, change both lines at once, with no reload (P-314). They stand there without a reading too, as for a harness that gives its tokens with its answer alone.
- **Checks:**
  - a. Given a Native turn of three model calls reading 40k, 45k and 49.1k tokens against 272k, then after each the meter reads 15%, 17% and 18%, and its tooltip ends with the turn's total.
  - b. Given a reading for thread A, when the person opens thread B, then B's meter shows B's reading or none.
  - c. Given a double click on the meter, then one `thread/compact/start` is sent, and the divider shows.
  - d. Given a Claude Code thread whose last request read 32k of 200k tokens, when the window reloads, then the meter reads 16% before anything else is sent.
  - e. Given `cost` with $0.42 worked out for the turn and $3.10 for the thread, then the tooltip ends with both lines; given neither known, then with the tokens, as before.
- **Test hooks:** `data-tb="composer.context"` with `data-tb-share` (whole percent), `data-tb-state="empty|reading|compacting"` and `data-tb-cost` (the turn's amount, or empty).
- **Sources:** `src/agent-relay.mjs:2185-2200`, `:2902`; WIRE-USAGE-01; CONV-COMPACT-01; LEDGER-COMP-26, LEDGER-COMP-42, LEDGER-COMP-56, LEDGER-COMP-155, LEDGER-CONV-173.

## Later

- **M3:** the meter's cost and the context management settings, with Usage and Settings.
- **M4:** New worktree, with its setup card; stash (Ctrl+S); dictation; screenshots, SnapShots and the Agent Browser's pictures into the draft; folders and files over the limits attached as paths; Cite; a background send (Ctrl+Enter) and a send to several models; threads in the @ menu; the project's recipes in the / menu; threads and projects in a named environment.

## The ledger's composer rows of M1

Every row of `ledger.md` in the composer area (COMP) with milestone M1, and the item or chapter that carries it. A row whose behaviour the new UI changes is marked restated. Rows marked (server) or (moves to the server) are carried where the server's work is specified; the composer shows what the server reports of them.

| Ledger row | Carried by |
|---|---|
| LEDGER-COMP-1 | COMPOSER-SENT-01 (the server names the gone files, WIRE-SUBMIT-04), restated: the reason shows in the composer's note line |
| LEDGER-COMP-2 | COMPOSER-FOLLOW-01, COMPOSER-QUEUE-01, restated: a follow-up's files are checked by its submit, or by Send now; one the server cannot start by itself stays queued with the reason under its line |
| LEDGER-COMP-3 | COMPOSER-ATTACH-01 |
| LEDGER-COMP-4 | COMPOSER-ATTACH-01, COMPONENT-PRESS-01 |
| LEDGER-COMP-5 | COMPOSER-SLASH-01 |
| LEDGER-COMP-6 | COMPOSER-SLASH-01, COMPOSER-MENTION-01, COMPOSER-KEYS-01 |
| LEDGER-COMP-7 | COMPOSER-SLASH-01, COMPOSER-MENTION-01 (the menu stays shut over the unchanged draft, also back from another thread) |
| LEDGER-COMP-8 | COMPOSER-MENTION-01 |
| LEDGER-COMP-9 | COMPOSER-MENTION-01 |
| LEDGER-COMP-10 | COMPOSER-MENTION-01, COMPOSER-SEND-01 |
| LEDGER-COMP-11 | COMPOSER-MENTION-01 |
| LEDGER-COMP-12 | COMPOSER-MENTION-01 |
| LEDGER-COMP-13 | COMPOSER-MENTION-01 |
| LEDGER-COMP-14 | COMPOSER-MENTION-01 |
| LEDGER-COMP-15 | COMPOSER-MENTION-01 |
| LEDGER-COMP-16 | COMPOSER-TEXT-01, COMPOSER-SEND-01 |
| LEDGER-COMP-17 | COMPOSER-ATTACH-01, LAYOUT-COMPOSER-01 |
| LEDGER-COMP-18 | COMPOSER-SENT-01 |
| LEDGER-COMP-19 | COMPOSER-SENT-01 |
| LEDGER-COMP-20 | COMPOSER-DRAFT-01 |
| LEDGER-COMP-21 | COMPOSER-PICKS-01 |
| LEDGER-COMP-22 | COMPOSER-ACCESS-01 (the server's policy for the thread's level) |
| LEDGER-COMP-23 | SIDEBAR-NEW-01, COMPOSER-SENT-01 (a refused new thread's draft comes back to the start screen, saying it was not sent) |
| LEDGER-COMP-24 | COMPOSER-MODEL-01 |
| LEDGER-COMP-25 | COMPOSER-MODEL-01 |
| LEDGER-COMP-26 | COMPOSER-CONTEXT-01 |
| LEDGER-COMP-27 | 15-wire (WIRE-SUBMIT-02's `context` step: the server builds the seed, S1-10b) |
| LEDGER-COMP-28 | COMPOSER-PICKS-01, COMPOSER-MODEL-01 |
| LEDGER-COMP-29 | COMPOSER-EFFORT-01 |
| LEDGER-COMP-30 | COMPOSER-ACCESS-01 (the pick applies to the thread's next turn) |
| LEDGER-COMP-31 | COMPOSER-MODEL-01 |
| LEDGER-COMP-32 | COMPOSER-EFFORT-01 |
| LEDGER-COMP-33 | COMPOSER-EFFORT-01 |
| LEDGER-COMP-34 | COMPOSER-MODEL-01 |
| LEDGER-COMP-35 | COMPOSER-QUEUE-01, WIRE-COEXIST-03 |
| LEDGER-COMP-36 | COMPOSER-SEND-01 (Configure opens LAYOUT-MODAL-01's dialog in M1) |
| LEDGER-COMP-37 | COMPOSER-SLASH-01 |
| LEDGER-COMP-38 | COMPOSER-DRAFT-01, SIDEBAR-NEW-01, SIDEBAR-STATUS-01 |
| LEDGER-COMP-39 | COMPOSER-QUEUE-01 (the server holds the queue after a Stop, WIRE-SUBMIT-01) |
| LEDGER-COMP-40 | COMPOSER-QUEUE-01 |
| LEDGER-COMP-41 | COMPOSER-FOLLOW-01, CONV-MSG-01 |
| LEDGER-COMP-42 | COMPOSER-CONTEXT-01, COMPONENT-PRESS-01 |
| LEDGER-COMP-43 | COMPOSER-QUEUE-01 |
| LEDGER-COMP-44 | COMPOSER-DRAFT-01; the collaboration mode is M2's |
| LEDGER-COMP-45 | COMPOSER-DRAFT-01, COMPOSER-SENT-01 |
| LEDGER-COMP-46 | COMPOSER-DRAFT-01 |
| LEDGER-COMP-47 | COMPOSER-SENT-01 |
| LEDGER-COMP-48 | COMPOSER-QUEUE-01, COMPONENT-PRESS-01 |
| LEDGER-COMP-49 | COMPOSER-FOLLOW-01 |
| LEDGER-COMP-50 | COMPOSER-FOLLOW-01 (`cannot-steer`); Trebell Native can steer |
| LEDGER-COMP-51 | COMPOSER-QUEUE-01 (the queue waits after a failed turn, WIRE-SUBMIT-01) |
| LEDGER-COMP-52 | 15-wire (WIRE-SUBMIT-01: the server gives a new thread the tool groups its task needs, WW-NEW-2) |
| LEDGER-COMP-53 | COMPOSER-MENTION-01 |
| LEDGER-COMP-54 | COMPOSER-ATTACH-01, COMPOSER-PASTE-01 |
| LEDGER-COMP-55 | COMPOSER-SENT-01, CONV-MSG-01 |
| LEDGER-COMP-56 | COMPOSER-CONTEXT-01 |
| LEDGER-COMP-57 | COMPOSER-SEND-01, restated: the submit is the only way a message goes, so there is no fallback to lose anything in |
| LEDGER-COMP-58 | COMPOSER-QUEUE-01 (the server keeps a follow-up whose start fails in the queue, `src/agent-relay.mjs:2670-2671`) |
| LEDGER-COMP-59 | COMPOSER-SLASH-01 |
| LEDGER-COMP-136 | 15-wire (WIRE-SUBMIT-04 `files-missing`), COMPOSER-SENT-01 |
| LEDGER-COMP-140 | COMPOSER-MENTION-01 |
| LEDGER-COMP-141 | COMPOSER-MENTION-01 |
| LEDGER-COMP-142 | COMPOSER-MENTION-01 |
| LEDGER-COMP-143 | COMPOSER-MENTION-01 |
| LEDGER-COMP-144 | COMPOSER-MENTION-01 |
| LEDGER-COMP-145 | COMPOSER-MENTION-01 |
| LEDGER-COMP-146 | COMPOSER-QUEUE-01 |
| LEDGER-COMP-147 | COMPOSER-ATTACH-01 |
| LEDGER-COMP-148 | 15-wire (WIRE-SUBMIT-01: the server builds the context's focus from the draft's chips, S1-10b) |
| LEDGER-COMP-150 | COMPOSER-ACCESS-01; 15-wire (WIRE-SUBMIT-01: the shared modules build the policy) |
| LEDGER-COMP-151 | 15-wire (WIRE-SUBMIT-01) |
| LEDGER-COMP-152 | COMPOSER-MODEL-01, restated: in M1 the picker shows Trebell Native's models; each harness's own menus come in M2 |
| LEDGER-COMP-153 | COMPOSER-EFFORT-01 |
| LEDGER-COMP-154 | COMPOSER-EFFORT-01 (the server's model list says which models are fast) |
| LEDGER-COMP-155 | COMPOSER-CONTEXT-01 (the server's reading) |
| LEDGER-COMP-156 | COMPOSER-MODEL-01 (the server's default model) |
| LEDGER-COMP-157 | COMPOSER-MODEL-01 |
| LEDGER-COMP-158 | COMPOSER-MODEL-01 |
| LEDGER-COMP-159 | COMPOSER-QUEUE-01, WIRE-COEXIST-03 |
| LEDGER-COMP-160 | COMPOSER-QUEUE-01 (Move up and Move down reorder the server's queue; a queued follow-up that needs a tool still missing is the server's to hold) |
| LEDGER-COMP-161 | WIRE-COEXIST-03, restated: the new UI never uses the classic window's own queue |
| LEDGER-COMP-162 | 15-wire (WIRE-SUBMIT-02's `compaction` step, S1-10b), restated: a compaction before a send is the submit's step, so no window holds a message for it |
| LEDGER-COMP-163 | COMPOSER-TEXT-01, LAYOUT-COMPOSER-01 |
| LEDGER-COMP-165 | COMPOSER-QUEUE-01 |
| LEDGER-COMP-172 | COMPOSER-HISTORY-01 |
| LEDGER-COMP-173 | COMPOSER-PICKS-01 |
| LEDGER-COMP-174 | COMPOSER-SEND-01 |
| LEDGER-COMP-176 | COMPOSER-SLASH-01 (in M1 `/model` opens LAYOUT-MODAL-01's dialog) |
| LEDGER-COMP-180 | COMPOSER-SEND-01 |
| LEDGER-COMP-181 | COMPOSER-SLASH-01 (`/palette`); a harness with no models is M2's |
| LEDGER-COMP-182 | COMPOSER-ATTACH-01, restated: files left out past 100 are counted in the note line |
| LEDGER-COMP-184 | 15-wire (WIRE-SUBMIT-01 check a: the server's `thread/start` equals the recorded rows) |
| LEDGER-COMP-186 | 15-wire (WIRE-SUBMIT-01 check a: the server's `turn/start` equals the recorded rows); the recipe case waits for recipes, M4 |
