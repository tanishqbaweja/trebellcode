# 00 Principles

The rules every screen of the new UI follows: what the product puts first, how it shows the model at work, how it speaks, how it looks by role, how dense it is, how it moves and how it asks for the person's attention. Later chapters apply these rules to their own surfaces; where a later item and a principle disagree, the principle wins until the item's chapter changes it through its changelog.

**Changelog.**

- 2026-12-25 (M4-spec): PRIN-NATIVE-01: from step 4 on a thread that is archived, or works in a WSL system or on a linked computer, has its message box like any other. PRIN-ATTENTION-01: a snoozed thread that needs the person comes back and calls them, and a private thread calls nobody while private details are covered; what else reaches the person, inside the window, on the icon and from a browser tab, and each event told once with several windows. PRIN-KEYS-01: what step 4 adds to the table of commands is the new UI's alone, and a program in a terminal and a page in Browser get the keys that are theirs. Reason: 02-sidebar (SIDEBAR-AWAY-01, SIDEBAR-SNOOZE-01, SIDEBAR-PRIVATE-01), 24-projects (PROJECT-ENV-01), 12-desktop (DESKTOP-NOTIFY-01, DESKTOP-WINDOWS-01), 07-terminal, 13-keyboard-and-focus.
- 2026-12-25 (M4-spec): PRIN-LOOK-01: added and removed lines are green and red, or blue and orange. Reason: 06-right-panel (DIFF-VIEW-01).
- 2026-12-24 (M3-spec): PRIN-NATIVE-01: a thread of Trebell Native keeps its provider, as every thread keeps its harness, its profile and its model; the provider picked in Settings is where new threads start, and a pick there no longer leaves open threads without their model. PRIN-ATTENTION-01: alerts and sounds are two settings, the window plays the sounds itself, and a turn that finished well can be left out. PRIN-DENSITY-01 and PRIN-LOOK-01 gain the values of Settings (Tight, the person's themes and fonts, contrast) and eight colours for charts, one for each harness. PRIN-KEYS-01: one command can have several keys. Reason: 09-settings, 10-usage and 19-providers (PROVIDER-CHOOSE-01).
- 2026-12-24 (S2-codex): PRIN-NATIVE-01: now that threads run in Codex too, a fresh install, which names Codex without anyone having chosen it, still starts its first thread in Trebell Native (check a). Codex is the person's default once the first run is done.
- 2026-12-24 (S2-steps): PRIN-LOOK-01: code has one tint of its own, for what stands in quotes, made of the amber and the text. Its other tones are the text's own. A program's own colours in an output are six tokens. Reason: a command and a file in an opened step show in the colours of their language, and an output in its program's (CONV-STEP-02).
- 2026-12-24 (S2-sends): PRIN-NATIVE-01: every thread runs in its own harness and profile, and a window can work in all of them at once. The active harness is only the app's default, which a first new thread starts from. Reply in Cursor and Switch to Trebell Native are gone: a thread's composer is there when it opens. Reason: the goal's step 2, one way of working for every harness.
- 2026-12-22 (U2-3): PRIN-NATIVE-01 keeps reading a thread separate from the deliberate press to reply on its selected Cursor profile.

- 2026-12-21 (U2-1): PRIN-NATIVE-01 separates watching a supported relay thread from choosing a harness or sending a message.

- 2026-12-21 (M1 integration): PRIN-NATIVE-01 distinguishes a listed thread from the active harness. A catalog may outlive the selection that produced it.

- 2026-12-17 (R1-5): PRIN-VOICE-02: money below a cent reads "Under $0.01" where it stands alone, as `strings.md` writes `format.money.underCent` by the strings check's rules. Reason: R1-5's review, finding 2.
- 2026-12-16 (R1-5): PRIN-VOICE-02: a duration below a second reads "Under 1s" where it stands alone (a step's tooltip, an opened step's facts) and "under 1s" inside a sentence ("Finished in under 1s"), and check b names both forms; an age under a minute reads "Now". Reason: U1-7's repair and U1-12a: every string starts as a sentence does (`strings.md`, How to read it), so the form that stands alone starts with a capital, and a fold line under a second is a whole sentence of its own.
- 2026-12-13 (R1-3): PRIN-CALM-01: a turn folds by itself once, when it ends, or, for a stopped turn, when the thread's next message is sent; the person's own press folds or opens a turn at any time, also while it runs. Reason: 03-conversation's fold line (CONV-FOLD-01), where a stopped turn stays itemised while it is the thread's newest and a running turn's work can be folded by the person, as the classic's cards can.
- 2026-12-13 (R1-3): PRIN-LOOK-01 and PRIN-DENSITY-01: the interface text size is the look's token, `--fs-ui` (13.5 px in direction A), not a fixed 14 px; PRIN-LOOK-01: the focus ring is no longer one of the accent's roles, as it uses the secondary text colour, and the green accent marks live work only. Reason: U1-1's questions on the tokens, as settled for U1-1.
- First written for `spec-M1-1`.

## Product

### PRIN-NATIVE-01 Trebell Native first

- **Milestone:** M1 (Native threads; Native first in the model picker; the missing key notice), M2 (every harness's threads, each in its own harness), M3 (Settings and Welcome start with Native).
- **What the person sees:** Trebell Native is the product's own agent, and it comes first wherever a harness or a model is chosen. A new thread runs in Trebell Native or in any other harness the person picks for it (COMPOSER-HARNESS-02), and from then on every message of that thread goes there, whatever other threads or the app's default do. When Native has no usable API key, the notices lane says so and how to add one. A thread this window can only read, because the server did not let it send there or, until M4, the thread works in another environment or is archived, shows a strip with its harness's name and "Back to classic" in the composer's place. From M4 every harness works in every environment (PROJECT-ENV-01), and a message to an archived thread brings it back (SIDEBAR-AWAY-01).
- **States:** a thread this window can send to / one it can only read / one it cannot read (its harness's name and "Back to classic") / Native without a usable key.
- **Data:** the active harness and whether Native's provider has a key: `agentRuntime` and `providerReady` in `/api/bootstrap` (`src/gui-server.mjs:1499`, `:1505`); a fresh install's active harness is Codex (`src/trebell-state.mjs:53`); Native's providers (`src/provider-manager.mjs:17-125`); the models offered (`GET /api/models`, `src/gui-server.mjs:3759`); a harness made active (`POST /api/agent-runtimes` with `action:"select"`, `src/gui-server.mjs:2398-2408`); the harness of each thread in the feed (WIRE-FEED-03, S1-11).
- **Rules:**
  - Native is first in every list of harnesses, models and setup steps.
  - Native is named "Trebell Native", and each harness by the name the classic UI gives it (`ui/src/App.jsx:391`).
  - The app's active harness is a default: where a person's first new thread starts, and what classic windows follow. The new UI never changes it to open, read or send to a thread, and a thread never waits for it.
  - Every fresh install names Codex as its active harness. That is nobody's choice until the first run is done (`onboardingComplete` in `/api/bootstrap`), so until then a first new thread starts in Trebell Native.
  - The provider picked in Settings is one too. A thread of Trebell Native goes on with the provider its last message went to, and its composer lists that provider's models, until the person picks a model of another provider in it (PROVIDER-MODELS-01, M3).
  - A thread whose harness the agent socket lists in `relayThreads` shows its saved and live items in the same conversation, and one whose harness it lists in `harnessSends` too gets its composer with it (COMPOSER-HARNESS-01). Opening either starts nothing. Each grant belongs to the socket that gave it: a window whose new hello leaves one out goes back to reading, with the draft kept.
  - Use the owner in the feed or the thread's own record. Missing ownership does not mean Native, and missing access does not mean Full access. Do not infer either from a model list.
  - A model list belongs to one harness and one profile, or one of Native's providers, and is never used for another. Native's own list and key are what the server reports for Native, whichever harness is the default.
  - What the new UI sends for a Native turn is what the classic UI sends for the same input (the shared parameter modules of S1-4a and S1-4b; `tests/native-one-config-parity.test.mjs` keeps the benchmark runner's requests unchanged).
- **Checks:**
  - a. Given a fresh install, whose default harness is Codex, when `/next/` opens, then the start screen offers a new thread in Trebell Native with its composer ready, and nothing is sent to change the default.
  - b. Given that screen, when the person sends a message, and another in an open Native thread, then both run in Trebell Native and the footer still names Codex.
  - c. Given Native is active and `providerReady` is false, when `/next/` opens, then the notices lane shows the missing key notice.
  - d. Given a Claude Code thread, when the person opens it and sends, then no `thread/resume` is sent, and one submit goes to Claude Code in the profile the thread keeps.
  - e. Given providers A and B offering the same model id and a new draft on A, if B is picked in Settings during a drop, Enter while the new setup is being read sends nothing. After the read the draft's message goes to B, and one in an open thread that ran on A goes to A. A failed read offers Retry, and nothing goes to A in its place.
  - f. Given a harness this socket can read but not send to, opening the thread shows that harness's work, its name and "Back to classic", with no composer.
- **Test hooks:** `data-tb="harness.otherThread"`, `data-tb="harness.relayThread"`, `data-tb="notice"` with `data-tb-kind="native-key"`.
- **Sources:** `src/gui-server.mjs:1486-1517`; `src/trebell-state.mjs:53`; `src/runtime-capabilities.mjs:35-37`; LAYOUT-EMPTY-01; LAYOUT-NOTICES-01.

### PRIN-LIVE-01 The model's work, shown as it happens and in order

- **Milestone:** M1 (Trebell Native), M2 (every harness).
- **What the person sees:** from the moment they press Send, the conversation shows the turn at work: the working line at once, each step Trebell or the harness reports, the model's text as it is written (its narration between tool calls too), its reasoning where the provider gives it, and each tool call as it starts, with its output while it runs. Everything shows in the order it happened, as soon as the server reports it. Nothing waits for the turn's end, and nothing is shown that did not happen.
- **States:** sending (no turn yet) / starting (a named step) / working / waiting on the person / stopping / ended.
- **Data:** the submission's steps (WIRE-SUBMIT-02, S1-10a); the turn's phases (WIRE-PHASE-01, S1-7b); text items with ids and offsets (WIRE-SEGMENT-01, WIRE-STREAM-01; S1-7a, S1-8, S1-9); tool items as they start and end (`src/agent-relay.mjs:2122-2142`); command output while it runs (WIRE-STREAM-02, S1-12).
- **Rules:**
  - The order on screen is the order of the turn's items on the server (WIRE-SHAPE-01).
  - Every named step, clock and count comes from what the server reports. A clock counts from a real start time; no timer stands in for progress the server did not report.
  - Text shows as soon as it arrives: the UI may gather what arrives within one frame into one paint, never longer.
  - A thread opened again, or a window that reconnects, shows its running turn the same way: in order, with the text so far (WIRE-RESUME-01, WIRE-RESYNC-02).
- **Checks:**
  - a. Given a scripted Native turn that writes text, runs a command printing a line every 500 ms for 2 s, then writes more text, when the person sends, then the conversation shows the first text, the command with its output growing, and the second text, in that order, each before the turn ends.
  - b. Given the same turn, when the person opens another thread while the command runs and comes back, then the same items show in the same order, with the text and output so far.
  - c. Given any turn, then every step name the working line shows matches a phase or submission step the server sent.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-item-id` and `data-tb-kind`; `data-tb="turn.working"` (03-conversation).
- **Sources:** `src/native-agent-session.mjs:572-606` (today's Native drafts, hidden until they read as an answer and withdrawn at a tool call); `src/agent-relay.mjs:2106-2118` (today's merged reply); LEDGER-CONV-14, LEDGER-CONV-15, LEDGER-CONV-30.

### PRIN-CALM-01 Calm streaming

- **Milestone:** M1.
- **What the person sees:** text grows in place at the end of its row; the rows above it stay where they are; a block of text that is finished is drawn once and does not flash or animate again; a new block fades in once; the working line stays from the press until it becomes the turn's fold line; a turn folds by itself once: when it ends, or, for a stopped turn, when the thread's next message is sent (CONV-FOLD-01). Only the person's own press folds or opens a turn at any other time.
- **States:** streaming / finished / shown again (after a thread switch or a scroll back).
- **Data:** text deltas with offsets (WIRE-STREAM-01, S1-8); text drawn at most once a frame per item (`ui/src/text-frame-buffer.js:1-30` does it for the classic's one reply); finished Markdown blocks kept apart from the open tail (`ui/src/markdown-blocks.js:1-7`, `ui/src/components/ChatMarkdown.jsx:94`).
- **Rules:**
  - Growing text never moves a row above it.
  - A reply already shown never animates again: not after a thread switch, a scroll that draws it again, or a reload.
  - Replaced text folds in place without moving what follows it (WIRE-SEGMENT-02).
  - The turn's live tool line is one row for the whole turn: its words change, its place does not.
- **Checks:**
  - a. Given a 40-turn thread at its end and a reply streaming 24 characters 32 times a second for 4 s, then no row above the streaming row changes its distance from the top of the conversation's content.
  - b. Given a finished reply, when the person opens another thread and comes back, then no animation runs on the reply's blocks.
  - c. Given a running turn, then the element with `data-tb="turn.working"` keeps the same `data-tb-key` from the press of Send until it reads as the turn's fold line.
- **Test hooks:** `data-tb="turn.working"` with `data-tb-key`; `data-tb="turn.item"`.
- **Sources:** `ui/src/text-frame-buffer.js:1-30`; `ui/src/markdown-blocks.js:1-7`; LEDGER-CONV-2, LEDGER-CONV-8, LEDGER-CONV-31.

### PRIN-KEYS-01 Keyboard first

- **Milestone:** M1 (the commands of the M1 surfaces), M3 (the Shortcuts page of Settings), M5 (focus after every action).
- **What the person sees:** every action can be done from the keyboard, with the shortcuts of Trebell's command table and the person's own rules, the same in both UIs; what step 4 adds to the table is the new UI's alone (KEYS-TABLE-02). Focus always shows. Escape closes the top layer and nothing under it. Typing outside a field goes to the composer (04-composer).
- **States:** focus in an area (LAYOUT-FOCUS-01) / a layer open (menu, picker, modal, palette) / an input method composing.
- **Data:** the command table and defaults (`ui/src/keybindings.js:1-47`, 61 commands); the person's rules (`keybindingRules` and the older `keyboardShortcuts`, `src/trebell-state.mjs:48-49`, read by `normalizeKeybindingRules`, `ui/src/keybindings.js:53`).
- **Rules:**
  - A command's shortcut is shown in its tooltip and menu entry.
  - No shortcut fires while an input method composes, and plain keys never trigger a command while the focus is in a text field.
  - The new UI reads the same rules the classic reads, a command can have several keys, and from M3 Settings writes them one command at a time (SETTINGS-KEYS-01).
  - Every control reachable by mouse is reachable by Tab, in reading order, inside its area.
  - From M4 a program in a terminal and a page in Browser get the keys that are theirs, and the commands keep the others (TERMINAL-KEYS-01, BROWSER-TAB-01).
- **Checks:**
  - a. Given the person's rule binding `sidebarToggle` to Ctrl+Alt+S, when they press Ctrl+Alt+S in the new UI, then the sidebar hides, and Ctrl+B does nothing.
  - b. Given an input method composing in the composer, when Enter ends the composition, then nothing is sent.
  - c. Given a menu open over the composer, when the person presses Escape, then the menu closes, the composer keeps its draft and the focus.
- **Test hooks:** `data-tb-area` on each focus area (LAYOUT-FOCUS-01); `data-tb-shortcut` on each control that shows a shortcut, holding the command id.
- **Sources:** `ui/src/keybindings.js:1-47`, `:53`; `src/trebell-state.mjs:48-49`; LEDGER-KEY-1, LEDGER-KEY-2.

### PRIN-THIN-01 The thin client

- **Milestone:** M1.
- **What the person sees:** the same thread reads the same in every window, and what the agent may do in a thread follows that thread's own settings, whatever another window or the composer shows. The new UI shows what the server reports and sends what the person asks for; the server decides.
- **States:** none of its own: it governs every other item.
- **Data:** the submit (WIRE-SUBMIT-01, S1-10a); the feed (WIRE-FEED-01, S1-11); the thread's access level sent with the agent's tool calls (WIRE-REQUEST-01, S1-13); server times on turns (`startedAtMs`, `completedAt`, `durationMs`; `src/agent-thread-store.mjs:299-304`, `:341-347`); the clock offset in the hello's answer (WIRE-HELLO-01).
- **Rules:**
  - One request per intent: a send is one submit, after which the server runs every step.
  - Anything that depends on a thread's settings (its access level, model, harness, folder) is decided by the server from the thread's record, never from the composer or the open thread of a window. The classic window breaks this today in the places `window-work.md` section 10 lists.
  - Statuses, sections, unseen marks and durations are the server's: the UI shows them and never works them out from its own clock or from the frames it happened to see.
  - The UI keeps nothing the server needs. Closing every window of the new UI loses only drafts not yet sent and the view (scroll, folds), and drafts are kept in the browser (WIRE-COEXIST-01).
- **Checks:**
  - a. Given a Supervised thread running in the background while the composer shows Full access for another thread, when that thread's agent calls the computer tool to click, then the new UI refuses the click with the Full access reason.
  - b. Given a turn whose server start time is 3 s before the page's clock reading at the moment its `turn/started` arrives, then the working line reads "0:03" at once, not "0:00".
  - c. Given every window of the new UI closed while a turn runs, when one opens again, then the turn shows running with its work so far.
- **Test hooks:** `data-tb="turn.working"` with `data-tb-clock`; the bridge stub of the e2e suite records each computer call and its answer.
- **Sources:** WW-REQ-5, WW-TOOL-8, WW-TOOL-12, WW-TOOL-16, WW-QUEUE-8; `ui/src/turn-support.js:66-71`; `ui/src/App.jsx:3253`.

## Voice and strings

### PRIN-VOICE-01 How the UI speaks

- **Milestone:** M1.
- **What the person sees:** short, plain words in sentence case. The app's own steps in the present tense, with no ellipsis ("Saving a checkpoint", "Reading the repository"): the working mark already says the step is under way. Errors say what happened and what to do next, in one or two sentences. Things go by Trebell's names: Trebell Native, the harnesses as the classic names them, thread, project, General chat.
- **States:** none: it governs every string.
- **Data:** `strings.md` (R1-3); the harness names (`ui/src/App.jsx:391`).
- **Rules:**
  - No exclamation marks, no em dashes, no dash between spaces used as one, and no three dots: an ellipsis character only where text is cut.
  - Numbers as digits (PRIN-VOICE-02).
  - No apologies, jokes or filler ("please", "oops", "sorry", "simply").
  - No internal ids, method names, JSON or paths of Trebell's own code on screen, except in the error screen's report (LAYOUT-ERROR-01).
  - Capitals only to start a sentence or a name, and for acronyms (API, MCP, PR, URL, ID, CPU).
- **Checks:**
  - a. Given `strings.md`, when the strings check runs, then no string holds an exclamation mark, an em dash, a spaced hyphen used as a dash, three dots, or one of the filler words.
  - b. Given `strings.md`, then every string id is used by the UI's code and every string the UI's code shows has an id there.
- **Test hooks:** the strings check (a unit test over `strings.md` and the UI's string module).
- **Sources:** LEDGER-CONV-13 (plain words, never the raw JSON body).

### PRIN-VOICE-02 Times, numbers and units

- **Milestone:** M1.
- **What the person sees:**
  - A clock that runs reads `0:42`, `12:05`, `1:02:09` (minutes and seconds, hours once past an hour), in tabular figures so it does not jitter.
  - A finished duration reads `42s`, `3m 4s`, `1h 2m` (seconds dropped from an hour on). Below a second it reads "Under 1s" where it stands alone (a step's tooltip, an opened step's facts) and "under 1s" inside a sentence ("Finished in under 1s").
  - Counts read as digits with thousands separators: `1,224`.
  - Tokens read `950`, `18.2k`, `412k`, `1.2M` (one decimal below 100k, none from 100k to 1M, one from 1M).
  - Percentages are whole: `42%`. Money has two decimals, `$0.42`, and reads "Under $0.01" below a cent, where it stands alone. Sizes read `640 KB`, `2.4 MB`.
  - Ages in lists read "Now", `5m`, `3h`, `2d`, then the date in the person's locale past 7 days; times of day and dates follow the person's locale.
- **States:** running (a clock) / finished (a duration).
- **Data:** turn times from the server (`startedAtMs`, `durationMs`; `src/agent-thread-store.mjs:299-304`, `:341-347`); token readings (`thread/tokenUsage/updated`, `src/agent-relay.mjs:2146-2168`).
- **Rules:**
  - A clock switches to the duration form the moment its turn ends, with the server's duration.
  - The same quantity reads the same way everywhere it shows.
- **Checks:**
  - a. Given running times of 42,000 ms, 725,000 ms and 3,729,000 ms, then the clock reads `0:42`, `12:05` and `1:02:09`.
  - b. Given finished durations of 400 ms, 42,000 ms, 184,000 ms and 3,725,000 ms, then, standing alone, they read "Under 1s", `42s`, `3m 4s` and `1h 2m`; and a turn that ended in 400 ms reads "under 1s" inside its fold line, "Finished in under 1s".
  - c. Given 950, 18,240, 412,000 and 1,234,000 tokens, then they read `950`, `18.2k`, `412k` and `1.2M`.
  - d. Given a turn that ends while its clock shows `3:03`, then the fold line reads the server's `durationMs` in the duration form.
- **Test hooks:** `data-tb-clock` on every running clock; unit tests of the time and number formats.
- **Sources:** `src/agent-thread-store.mjs:13-17` (a turn's duration from its server start time).

### PRIN-VOICE-03 One string layer

- **Milestone:** M1.
- **What the person sees:** the same thing is always called the same thing.
- **States:** none.
- **Data:** `strings.md` (R1-3); the UI's string module (U1-1).
- **Rules:**
  - Every visible string comes from the string module by its id, and the module comes from `strings.md`.
  - A sentence is one string with named placeholders (`{count} files`), never pieces joined in code; a string that counts has its one and other forms.
  - Text from the person and from the model is shown as written, in its own direction (`dir="auto"`, M5).
- **Checks:**
  - a. Given the UI's source, when the strings check runs, then no text shown to the person is written outside the string module.
  - b. Given the string for "{count} files" with 1 and with 14, then it reads "1 file" and "14 files".
- **Test hooks:** the strings check.
- **Sources:** README (Strings).

## The look

### PRIN-LOOK-01 Colour, type and shape by role

- **Milestone:** M1 (tokens, dark and light), M3 (the person's themes, one for dark and one for light, their fonts and sizes, contrast: SETTINGS-LOOK-01, SETTINGS-TYPE-01).
- **What the person sees:** Trebell's look as its website has it: warm charcoal (dark) and paper (light), one green accent, Gabarito for titles, Inter for the interface, JetBrains Mono for code, and a few deliberate touches: a thin rail down a running turn with one tick per step, the mascot small in empty states, numbers in tabular figures. This is direction A, which the build follows until the owner picks a direction; changing it changes the tokens, not the items.
- **States:** dark / light (and later the person's themes, M3).
- **Data:** the tokens file (`ui-next/src/theme/tokens.css`, U1-1); the appearance settings `appearance` and `appearanceMode` (`src/trebell-state.mjs:38-39`); the classic writes its first-frame key whenever it applies them (`ui/src/App.jsx:2037`), the new UI only its own (WIRE-COEXIST-01); Inter and JetBrains Mono are already Trebell's packages (`package.json:70-71`), Gabarito comes with U1-1.
- **Rules:**
  - Colours by role, each with a dark and a light value in the tokens file: canvas; sidebar; card (cards and the composer); raised (hover); border; strong border; text; secondary text; muted text; primary button and its text; accent (links, the working mark, the running rail); the focus ring (the secondary text colour); needs you (approval, question); failed; finished and not yet seen (an ink check, no colour of its own); what stands in quotes in code (the text with a little of the amber), the one tint code has beside the text's own tones; the six colours a program gives its own words in an output (red, green and yellow are the failed, added and needs-you colours, blue, magenta and cyan their own).
  - Type by role: title (Gabarito), interface (Inter, at the look's interface size, the token `--fs-ui`: 13.5 px in direction A), conversation text (Inter, 15 px), code (JetBrains Mono); numbers in tabular figures.
  - Shape by role: the card and composer radius, and the control radius.
  - No colour, face, size or radius is written anywhere but the tokens file.
  - Every text role meets 4.5:1 contrast on each surface it sits on, in dark and light.
  - No purple or violet, no glow, gradient, shimmer or ambient background.
  - A status is never told by colour alone: each has its mark or word too.
  - Added and removed lines are green and red, or blue and orange for those who cannot tell green from red (`look.changes`, M4). That pick sets `--add`, `--del` and their two grounds, `--add-ground` and `--del-ground`, in both modes and over a person's theme, and nothing else: a program's own colours in an output keep theirs (DIFF-VIEW-01).
  - What the look sets is what a person's theme and fonts replace, token by token (M3), with two tokens more, `--font-conv` and `--fs-code`. The limits on colour (no purple, one green accent) are for Trebell Code's own themes. In every theme text reaches 7:1 and every other text role, the accent and the states 4.5:1 on canvas, sidebar and card, the focus ring 3:1 (SETTINGS-LOOK-01).
  - Charts have eight colours of their own, one for each harness (`--chart-native` to `--chart-muse`, USAGE-CHART-01). They stand for the harness and for nothing else, and a theme of the person's own keeps those of its mode.
  - The first frame takes the appearance cached in the new UI's own key (LAYOUT-LOADING-01). Once the settings answer, their appearance wins at once, with no transition, and is cached: it may differ when the look was changed in the classic since, which writes only its own key (WIRE-COEXIST-01).
- **Checks:**
  - a. Given the UI's source, when the look check runs, then no colour value (hex, `rgb`, `hsl`, `oklch`) appears outside the tokens file.
  - b. Given the tokens, when the contrast script runs, then every text role on canvas, sidebar and card reaches 4.5:1 in dark and light.
  - c. Given light cached in `trebell-next:appearance`, when `/next/` loads, then its first painted frame is light; and when the settings then answer `appearanceMode` "dark" (the look changed in the classic meanwhile), then the page turns dark at once, with no transition, and `trebell-next:appearance` says dark.
- **Test hooks:** `data-tb-theme="dark|light"` on the root element; the look check and the contrast script.
- **Sources:** `src/trebell-state.mjs:38-39`; `package.json:70-71`; `ui/index.html:9-18` (the classic's first-frame appearance).

### PRIN-DENSITY-01 Density

- **Milestone:** M1 (comfortable), M3 (the compact setting).
- **What the person sees:** a comfortable layout by default: sidebar rows 32 px tall on an 8 px spacing grid, interface text at the look's interface size (`--fs-ui`, 13.5 px in direction A), conversation text at 15 px, the conversation in a reading width of about 44 rem. Spacing in Settings (M3) offers Tight beside it, `compact` in the tokens: rows of 28 px, headings of 24 px, three quarters of the spaces between things and a conversation line height of 1.5 (SETTINGS-TYPE-01). One line per tool step, and one line for a finished turn's folded work.
- **States:** comfortable / compact.
- **Data:** the tokens file (U1-1); the conversation width setting (M3, LAYOUT-LANE-01).
- **Rules:**
  - Spacing and sizes come from the tokens; a component never sets its own pixel sizes for text or rows.
  - The conversation keeps more space between a message and the work under it than between two steps of that work.
- **Checks:**
  - a. Given the comfortable density, then each sidebar row is 32 px tall.
  - b. Given a 1600 by 980 window with the sidebar at 264 px and the right panel closed, then the conversation lane is 44 rem wide and centred in the main column.
- **Test hooks:** `data-tb="sidebar.row"`; `data-tb="layout.lane"`; `data-tb-density="comfortable|compact"` on the root element.
- **Sources:** `ui/src/layout-preferences.js:1`.

## Motion and attention

### PRIN-MOTION-01 Nothing animates without end

- **Milestone:** M1.
- **What the person sees:** motion only marks a change. At rest nothing moves. While a turn works, the working mark pulses slowly; when it scrolls out of view, or the window is hidden, it stops; with reduced motion it does not move at all.
- **States:** idle / working, on screen (a stepped loop) / working, off screen or hidden (paused) / reduced motion (no loops, no transitions).
- **Data:** the panel animation setting `panelAnimationMs` (`src/trebell-state.mjs:40`, 0 by default, kept between 0 and 400 ms, `:364`); the person's reduced motion setting (the classic's handling: `ui/src/theme.css:187`, `ui/src/workspace-overlay.css:230`); the classic's idle check B15 (`ui/e2e/perf-budgets.spec.js:16`, `:23-38`).
- **Rules:**
  - With no turn running and nothing loading, no animation runs.
  - Anything that loops while work runs is stepped (at most 2 changes a second), paused while off screen or while the page is hidden, and off under reduced motion.
  - The UI's own transitions (a menu opening, a hover, a row changing state) last 120 to 160 ms and ease out. A new block of text fades in once, over 200 ms, and never again.
  - Panels opening and closing, and the start screen's composer moving to its docked place, follow `panelAnimationMs` instead, which the person sets from 0 to 400 ms (at once by default); reduced motion makes it 0.
  - No shimmer, glow, gradient sweep or bounce.
- **Checks:**
  - a. Given a chat after a finished turn, the start screen and the error screen, when each settles for 1.5 s with the pointer away, then `document.getAnimations()` holds no running animation with infinite iterations (PERF-P6).
  - b. Given a running turn, then the working mark's animation uses a stepped timing with at most 2 changes a second, and its play state is paused while its row is out of view and while the page is hidden.
  - c. Given reduced motion, when a turn runs and a block of text arrives, then no animation runs and no transition lasts longer than 0.01 ms.
- **Test hooks:** `data-tb-loop` on every element whose animation loops.
- **Sources:** `src/trebell-state.mjs:40`; `ui/src/theme.css:187`; `ui/src/workspace-overlay.css:230`; `ui/e2e/perf-budgets.spec.js:23-38`; LEDGER-PERF-14.

### PRIN-ATTENTION-01 Telling the person what needs them

- **Milestone:** M1 (statuses, notifications from the feed, the title), M4 (a notification that opens its thread, the taskbar badge).
- **What the person sees:** an approval, a question or a form waiting ("needs you"), and a turn that finished or failed while they were elsewhere, reach them where they are. The sidebar's statuses always show it (02-sidebar). The desktop shows one notification for each such event. The window's title counts the threads that need the person. From M4 a small notice inside the window tells of another thread while the person works in one, Trebell Code's icon has a number, and a browser tab can alert too (DESKTOP-NOTIFY-01).
- **States:** nothing waiting / needs you (n threads) / finished and not yet seen / failed and not yet seen.
- **Data:** each event in the feed with an id of its own (WIRE-FEED-02, S1-11); the notification settings `notifications` and `notificationSound` (`src/trebell-state.mjs:43-44`), read in the classic by `desktopNotify` (`ui/src/App.jsx:1869-1872`); the desktop bridge's `notify`, which hands its payload on as it is (`desktop/preload.cjs:27`); the desktop app has one window (`windowRef`, `desktop/main.mjs:867`), shows a notification only when that window is not both visible and focused, and a click brings the window back (`desktop/main.mjs:970-984`); a browser tab has no desktop bridge, so in M1 the desktop's one window is the only page that asks for notifications.
- **Rules:**
  - One notification per event: the window asks for one the first time an event's id reaches it and never again for that id, however often the thread's record comes back (a later change to the thread, the feed listed again after a reconnect). It passes the id along with the title and body.
  - The desktop app shows what its one window asks for, as it does today: M1 changes nothing in it. Two pages that can notify at once do not exist in M1; from M4 there can be several windows (DESKTOP-WINDOWS-01), and the desktop app shows each id once, whichever of them asks (S4-5).
  - No notification for a snoozed or archived thread. From M4 a snoozed thread that asks for something or fails is no longer snoozed, and calls as any other (SIDEBAR-SNOOZE-01).
  - From M4 none for a thread marked as private while "Cover private details" is on, and the title does not count it then (SIDEBAR-PRIVATE-01).
  - A notification names the thread and what it needs. In M1 a click brings the window back; from M4 it opens that thread (S4-5).
  - The title reads "Trebell Code", and "(n) Trebell Code" while n threads need the person.
  - Alerts off means nothing is sent to the desktop. With sounds on, the window plays one of its own for the same events, with alerts or without. With "Also when a turn finishes well" off, a turn that finished well calls nobody (SETTINGS-ALERTS-01, M3).
- **Checks:**
  - a. Given the new UI on the e2e bridge stub and a Native thread asking for an approval, then `notify` is called once, with that event's id; when the thread is then renamed and the socket drops and reconnects, so the record comes back with the same `attention.id` in a changed frame and in the list read again, then `notify` is not called again.
  - b. Given a snoozed thread whose turn finishes, then no notification is asked for.
  - c. Given two threads waiting on approvals, then the title reads "(2) Trebell Code"; once both are answered it reads "Trebell Code".
  - d. Given `notifications` false, when a thread needs the person, then nothing is sent to the desktop and the sidebar still shows the status.
  - e. Given the approval of check a answered, when the same thread asks for a second approval, then its event has a new id and `notify` is called once more.
- **Test hooks:** the e2e bridge stub records each `notify` call with its payload, the event's id included; `data-tb="sidebar.row"` with `data-tb-state` (02-sidebar).
- **Sources:** `ui/src/App.jsx:1869-1872`; `desktop/main.mjs:867`, `:970-984`; `desktop/preload.cjs:27`; WW-REQ-2, WW-REQ-9, WW-NOTE-22, WW-NOTE-64, WW-WIN-18; LEDGER-DESK-9.
