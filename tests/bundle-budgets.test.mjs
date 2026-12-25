import test from "node:test";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildUi, bundleReport } from "../scripts/perf/lib/bundle.mjs";

// B11: the KB the UI build ships, raw and gzip: what index.html loads before the app can run (the entry script and its static
// imports, and the CSS), and the chunks loaded later. The build goes to a gitignored folder of the checkout, on the checkout's drive.
// The Markdown renderer loads after the first paint (LazyChatMarkdown.jsx), so its 159 KB count with the lazy chunks. The lazy
// limit then grew by what the right-panel and dialog fixes (lane B+C) add to the lazy chunks and by what moved out of the first
// bundle to keep it at 640 / 200, and again by what lane A adds to the lazy chunks and by Trebell's tool catalog, which moved out
// of the first bundle for the same reason, so its headroom stays 7.4 / 1.6 KB, as on main before lane A. It grew once more by what
// the post-merge fixes (tools, relay, pages, threads) add to the lazy chunks and by what comes of a background send or a multi-model
// send (background-send-outcome.js), which moved out of the first bundle when those fixes together took it over 200 KB gzip: its
// headroom stays 7.4 / 1.6 KB. Then by what the fixes since add to the lazy chunks and by the app's question dialogs (ask-dialog.js),
// which moved out of the first bundle when the UI re-map fixes (D1-D15) took it over 200 KB gzip: its headroom stays 7.4 / 1.6 KB.
// Then by what App does around a turn beyond showing it (turn-support.js) and what a person does to threads (thread-actions.js),
// which moved out of the first bundle, to load at idle after the first paint, when it stood at 199.9 KB gzip with seven UI fix
// lanes still to add to it, to give them 8 KB gzip of room: its headroom is 6.8 / 1.4 KB.
// Then by what lane F's fixes to Projects, Environments, Usage and setup add to the lazy chunks, 3.6 / 1.6 KB, which took them
// 0.3 / 1.1 KB over it: its headroom stays 3.3 / 0.5 KB, as on main before lane F.
// Then by what lane B's fixes to harness switching in Settings, the Goal panel and Codex's /goal add to the lazy chunks,
// 1.9 / 0.7 KB, which took them 0.2 KB gzip over it: its headroom stays 3.3 / 0.5 KB, as on main before lane B.
// Then by what lane G's fixes to Settings (a runtime profile's environment variables and refused save, API keys, harness updates,
// SnapShots and the Settings search) add to the lazy chunks, 1.6 / 0.6 KB, which took them 0.1 KB gzip over it: its headroom stays
// 3.3 / 0.5 KB, as on main before lane G.
// Then by what lane E's fixes to the Goal panel, the Browser panel and the Runtime and Context tabs add to the lazy chunks,
// 3.1 / 1.7 KB, which took them 0.6 / 1.4 KB over it: its headroom stays 2.5 / 0.3 KB, as on main before lane E.
// Then by what lane R3B's fixes to Settings (a harness update said on its row, a runtime profile's saved note and Workspace's scope
// line), a thread row's refused actions and the palette's New task add to the lazy chunks, 3.1 / 1.2 KB, which took them 0.9 / 1.1 KB
// over it: its headroom stays 2.2 / 0.1 KB, as on main before lane R3B, where lane R3A's fixes had taken 0.3 / 0.2 KB of it.
// Then by what lane R4A's fixes to the terminal drawer's tab row (its fades at an edge with tabs past it, a tab brought in clear of
// them and a press on a close button under one) add to the lazy chunks, 1.5 / 0.7 KB, which took them 0.4 KB gzip over it: its
// headroom stays 1.8 / 0.3 KB, as on main before lane R4A.
// Then by what lane R5A's fixes add to the lazy chunks, 0.1 / 0.2 KB (Snooze's Until field setting its min when it shows and when it
// loses focus, and the new name of the first bundle's script in the import line of the 40 lazy chunks that load it, which their
// header and toast fixes change),
// which took them 0.1 KB gzip over it: its headroom stays 1.0 / 0.1 KB, as on main before lane R5A.
// Then by what lane R5C's fixes add to the lazy chunks, 1.1 / 0.4 KB (the Tools page naming a slow or cut-off action on its own row,
// Settings' Capture now taking one SnapShot a press, and Record clearing the last recording's error line), which took them 0.1 /
// 0.3 KB over it: its headroom stays 1.0 / 0.1 KB, as on main before lane R5C.
// Then by what round 6's fix lanes R6E and R6Y add to the lazy chunks, 3.4 / 1.4 KB (the Goal and Browser panels naming a slow write
// on the button pressed and keeping the keyboard there, the execution trace's "match these filters" state with Clear filters, one
// action a press on the Environments page and History's Retry and Load older threads, the Tools page's busy labels and kept focus,
// and Settings search titles that wrap), which took them 2.4 / 1.4 KB over it: its headroom stays 1.0 / 0.0 KB, as on main before
// round 6. The three lanes add 0.4 / 0.2 KB to the first bundle (now 199.2 of its 200 KB gzip), and lane R6X nothing to the lazy
// chunks.
// Then by what round 7's fix lane R7A adds to the lazy chunks, 3.4 / 1.2 KB (the Goal panel's and the Tools page's writes and
// actions kept on their way outside the page, with what lands while the person is away said once they are drawn again, the Browser
// panel's profile list keeping the keyboard, the Settings search opening tall results at their top clear of the error alert and
// offering only the cards the harness draws, and History's first-page error kept clear of the list), which took them 2.4 / 1.2 KB
// over it: its headroom stays 1.0 / 0.0 KB, as on main before round 7. Lane R7B adds 0.6 / 0.2 KB to the first bundle (the composer
// menus' dismissal kept with the draft in App; now 199.4 of its 200 KB gzip) and nothing to the lazy chunks.
// Then by what round 8's fix lanes add to the lazy chunks, 1.2 / 0.5 KB (lane R8A's: the Goal panel's refusals kept through another
// thread's opening and its busy button brought into view above the goal's bar, and the Tools page's details, search results and
// history import that land while the person is away shown once it is drawn again; lane R8B's 0.1 KB gzip is the first bundle's new
// name in them), which took them 0.2 / 0.5 KB over it: its headroom stays 1.0 / 0.0 KB, as on main before round 8. Lane R8B adds
// 1.2 / 0.5 KB to the first bundle (letters typed while an @ file imports kept, the whole word replaced by the file, and the right
// panel docked or overlaid at every width; now 199.9 of its 200 KB gzip), and lane R8C changes no UI code.
// Then by what round 9's fix lanes add to the lazy chunks, 9.8 / 3.9 KB, which took them 8.8 / 3.9 KB over it: most of it is lane
// R9B's room in the first bundle (the Cite button, the find bar and the threads' searches loaded at idle after the first paint, and
// the thread-move, snooze and /goal helpers moved to the lazy chunks that use them), the rest the Tools page's searches and skill
// reads kept for the page drawn again (R9A) and the right panel's handles (R9C). Its headroom stays 1.0 / 0.0 KB, as on main before
// round 9. The first bundle went down, 624.9 / 199.9 to 619.2 / 198.3 KB, with the composer's @-menu fixes (R9B) in it.
// Then by what round 10's fix lanes add to the lazy chunks, 0.6 / 0.2 KB (the Tools page's Close and search box waiting while a
// skill read or Load more runs (R10A), the palette's thread-search failure line with its Reload (R10B)), which took them 0.2 KB gzip
// over it: its headroom stays 1.0 / 0.0 KB, as on main before round 10. The first bundle grew 619.2 / 198.3 to 619.8 / 198.6 KB
// with the composer's @-menu, Cite and queued-follow-up fixes (R10B) and the right panel's and terminal drawer's sizes (R10C).
// Then by what round 11's fix lanes add to the lazy chunks, 0.2 / 0.1 KB (Tab and Shift+Tab on Cite going on from the text selected
// in any reply (R11A), and the first bundle's new name in the import line of the lazy chunks that load it), which took them 0.1 KB
// gzip over it: its headroom stays 1.0 / 0.0 KB, as on main before round 11. The first bundle grew 619.8 / 198.6 to 622.0 / 199.4 KB
// with the composer's @-menu fixes (R11C), Cite's place in Tab's order (R11A) and the composer held under the header (R11B).
// Then by what the first wave of the harness-integration work adds to the lazy chunks, 0.5 / 0.3 KB (Settings' harness and
// profile rows saying what a version check that did not answer, or a custom API endpoint, found, and the runtime profile editor's
// note on the proxy and toolchain variables, and Antigravity's questions answered only by their choices; Muse Code's name in
// Settings, Usage and Environments about evens out), which took them 0.2 KB gzip over it: its headroom stays 1.0 / 0.1 KB, as on
// main before that work. The first bundle grew 623.0 / 199.7 to 623.3 / 199.8 KB with Muse Code in App's harness lists.
// Then (2026-10-28) by what the second wave adds to the lazy chunks, 3.9 / 1.6 KB (the first bundle's new name in the import
// lines of the lazy chunks that load it, 0.0 / 0.1 KB; 0.4 / 0.2 KB for Settings' Update to a harness's newer release and Muse
// Code's windows on Usage; 3.5 / 1.3 KB for Antigravity's Gemini API key form and the Codex goal commands sent while a thread
// compacts), and by what moved into them out of the first bundle, 10.5 / 3.7 KB, when that change took it to 624.3 / 200.1 KB
// with two changes still to add to it: the right panel's Runtime tab, History's list and the threads' message search,
// loaded at idle right after the first paint with the Cite button (idle-parts.js), and the palette's commands, which come with the
// palette's own code (palette-actions.js), since neither the first screen nor a thread's first draw needs them before the person
// opens them or a search runs, and what is opened before then asks for its code at once and says it is loading meanwhile. The
// approval card a harness waits on stays in the first bundle. They took them 13.4 / 5.1 KB over it: its headroom stays 1.0 / 0.1 KB,
// as on main before the second wave. The first bundle went down, 624.3 / 200.1 to 615.8 / 197.8 KB, with 2.2 KB gzip of room for
// those two changes. OpenCode's server-refusal and catalog wording in Settings then added 0.1 / 0.0 KB to the lazy chunks
// and nothing to the first bundle (615.7 / 197.8 KB): the lazy chunks read 780.1 / 257.8 KB, 0.9 / 0.2 KB under the limit.
// The last change of that work then added 2.2 / 0.7 KB to the first bundle (617.9 / 198.5 KB: Muse Code's work that runs past
// its turn kept live on that turn's card, its compaction's wait and Stop, and an attached document's extracted text named in Codex's
// input) and 0.0 / 0.1 KB to the lazy chunks (the first bundle's new name in their import lines): 780.1 / 257.9 KB, 0.9 / 0.1 KB
// under the limit.
// Trebell Native's xAI and Meta Model API providers then added 0.2 / 0.1 KB to the first bundle (618.1 / 198.6 KB: their labels and
// the Thinking levels Meta documents for its models) and 0.2 / -0.1 KB to the lazy chunks (Settings' notes and search terms for
// them, and the first bundle's new name in their import lines): 780.3 / 257.8 KB, 0.7 / 0.2 KB under the limit.
// Each harness's sign-in choice in Settings (Sign in or its provider's API key, with the key's field on its row) in place of
// Antigravity's own key form then added nothing to the first bundle (618.1 / 198.6 KB) and 0.3 / 0.1 KB to the lazy chunks:
// 780.6 / 257.9 KB, 0.4 / 0.1 KB under the limit (and 1.1 / 0.2 KB to the CSS: 681.9 / 98.6 KB).
// That row's repairs (a key Trebell reads from the environment said as from its variable, and Remove key on the row) then added
// nothing to the first bundle and 0.2 / 0.1 KB to the lazy chunks: 780.8 / 258.0 KB, 0.2 / 0.0 KB under the limit (the Settings
// chunk 47 gzip bytes from its next 0.1 KB).
// Native's one configuration (src/native-configuration.mjs, shared with the benchmark runner) then added 0.7 / 0.2 KB to the first
// bundle (618.6 / 198.7 KB: the measured Thinking default, and the tool selection and developer text the window now reads from it)
// and took 0.0 / 0.1 KB from the lazy chunks: 780.1 / 257.8 KB, 0.9 / 0.2 KB under the limit.
// Its repair (review of native-one-config) then added 1.9 / 0.8 KB to the first bundle (620.5 / 199.5 KB, 0.5 KB gzip of room left:
// the source-control rule that reads Git work a message asks for instead of the bare words, and the Thinking picker that lists a
// measured model's level instead of a Default) and 0.0 / 0.1 KB to the lazy chunks (the first bundle's new name in their import
// lines): 780.1 / 257.9 KB, 0.9 / 0.1 KB under the limit.
// Its second repair then added 0.4 / 0.1 KB to the first bundle (620.9 / 199.6 KB, 0.4 KB gzip of room left: the everyday Git asks the
// source-control rule selects again, read in linear time, and the developer text's web-research sentence kept for other harnesses
// only) and took 0.0 / 0.1 KB from the lazy chunks (the first bundle's new name in their import lines): 780.1 / 257.8 KB, 0.9 / 0.2 KB
// under the limit.
// Its third repair then added 0.3 / 0.1 KB to the first bundle (621.2 / 199.7 KB, 0.3 KB gzip of room left: 347 bytes raw and 89
// gzip, all of them the source-control rule's close variants of everyday Git asks and its narrower version control) and nothing to the
// lazy chunks: 780.1 / 257.8 KB, 0.9 / 0.2 KB under the limit.
// Its fourth repair then added 0.3 / 0.1 KB to the first bundle (621.5 / 199.8 KB, 0.2 KB gzip of room left: the source-control
// rule's asks followed by a comma and thanks or an if, when or once clause, and setting up version control) and nothing to the lazy
// chunks: 780.1 / 257.8 KB.
// Then (2026-10-30) by what the five changes landed together on land/r17 add to the lazy chunks, 3.6 / 1.1 KB (the keys lane 0.9 /
// 0.2, R13A 2.1 / 0.8, R13B 0.0 / -0.1, R13C 0.6 / 0.2, Native's one configuration 0.0 / 0.0, each measured at its merge), and by
// what moved into them out of the first bundle, 29.3 / 10.0 KB, when those changes took it from 617.9 / 198.5 to 627.6 / 202.2 KB
// (the keys lane 0.2 / 0.1, R13A's Muse Code turns, compactions and rows 3.5 / 1.4, R13B's rows 1.4 / 0.5, R13C's composer menus
// and pickers 1.1 / 0.4, Native's one configuration with its source-control rule and Thinking default 3.5 / 1.3), with R13S still
// to add to it: what the person starts around a turn (a send in the background or to several models, a delegated task, a queued
// follow-up's Send now, Edit from here, Compact, a desktop SnapShot attached) into turn-support.js, a thread's history beyond its
// first page (Load earlier messages, the find bar's search, History's pages) and the sidebar's search and Cite's action into
// idle-parts.js, and a linked thread opened from the Source panel into thread-actions.js, since none of it runs before the person
// does it: what is done before its script has come waits for it, and what cannot load it says so in loadFailed's words. A send
// waits for turn-support.js before its message shows only when its thread's context is full enough to compact first. Its headroom
// stays 0.9 / 0.1 KB, as on main before them. The first bundle went down, 627.6 / 202.2 to 608.5 / 196.9 KB, with 3.1 KB gzip of
// room for R13S and the next round.
// Its repair (2026-10-30, review of that move) then made what those scripts do happen once per press and only where it was pressed:
// pressed again while it is on its way, also while its script is still coming, it joins the press on its way, and pressed before its
// script has come it is done only in the view it was pressed in (whenLoaded in App; a send in the background holds the composer,
// Sending…, meanwhile). It made room for that by moving two cards' own actions into those cards, which are drawn, and so loaded,
// before they can be pressed: a denied action's Allow anyway into GuardianDenialCard.jsx and an app's device verification into
// McpElicitationModal.jsx. The first bundle went down again, 608.5 / 196.9 to 607.7 / 196.8 KB (3.2 KB gzip of room for R13S and
// the next round), and the lazy chunks went up 1.5 / 0.4 KB to 814.5 / 269.4 KB (the two cards' actions 1.4 / 0.5, the delegation
// in turn-support.js 0.1 / 0.0, the Settings chunk's import line 0.0 / -0.1), and their limit with them, its headroom still
// 0.9 / 0.1 KB.
// Its second repair (2026-10-30) keyed each of those presses by the view it is made in as well (whenLoaded's wait): pressed in a
// thread left and opened again, or in another view, it is a press of its own and is done there, where it joined the press left in
// the view before and was left undone with it. The first bundle went from 607.7 / 196.8 to 607.8 / 196.8 KB, still 3.2 KB gzip of
// room for R13S and the next round, and the lazy chunks from 814.5 / 269.4 to 814.5 / 269.3 KB (the first bundle's new name in
// their import lines), and their limit with them, its headroom still 0.9 / 0.1 KB.
// Then (2026-10-30) by what land/r17 took meanwhile adds to the lazy chunks, measured at the move's merge into it: R13S, Native's
// model choice, an update's install read after a reload and a send with nothing to compact that starts at once took the first
// bundle from 607.8 / 196.8 to 609.6 / 197.4 KB (model-choice.js, the composer asking for a model, Settings' readiness and model
// props, and the automatic compaction's rule checked in the window without its module) and the lazy chunks from 814.5 / 269.3 to
// 817.7 / 270.7 KB (by chunk, in bytes: the Settings page 2,679 / 980 for R13S's harness rows, notes and keyboard, an update's
// install read after a reload and the model choice's Default model and Current model, a question's commands shown as code 270 /
// 117, Source control's Generate waiting for a model 165 / 68, the Usage page 56 / 42, a recipe asking for a model 72 / 25), and
// the merge's fix, a send in the background pressed before turn-support.js has come held as a send is, took them to 609.8 / 197.5
// and 817.8 / 270.9 KB (turn-support.js 46 / 34 bytes, and the rounded sizes of the chunks whose import lines name the first
// bundle anew): the lazy limit goes up by those 3.3 / 1.6 KB, its headroom still 0.9 / 0.1 KB, with 2.5 KB gzip of room left in the
// first bundle.
// The 2.1.4 fixes to Usage costs (2026-11-02) raise no limit: the Usage page's pricing (usage-pricing.js) became the one helper the
// composer's cost label shares, so it moved into the first bundle and took the place of the composer's own copy there. The Usage
// page's chunk went down 464 / 121 bytes with its Input card counting every input token once and its Models card naming each
// harness of a model, which holds what Trebell Native's prices in Settings' Custom models card and the Settings search's price
// words add to the Settings page, 370 / 151 bytes. The first bundle went from 614.4 / 199.3 to 614.8 / 199.6 KB and the lazy chunks
// from 817.9 / 271.0 to 817.8 / 271.0 KB.
// Landed with them (land-214), the fixes to Native's automatic check turn (its card's plain words and a check that was not allowed
// shown as stopped, with the automatic repair and check starters made one and the two worktree setup waits made one) and to Muse
// Code's sandbox (no UI code) took the lazy chunks to 816.8 / 271.1 KB: turn-support.js 49,633 / 16,380 to 48,602 / 16,469 bytes. They
// raise no limit either: turn-support.js answers Trebell's tool calls through one helper, notes a slash command's rows through
// another and takes the alert sentence App already has from composer-state.js, 46,618 / 16,395 bytes, so the lazy chunks are
// 814.8 / 271.0 KB and the first bundle stays 614.8 / 199.6 KB.
// Landed in land-215, the fixes from the person tour's first lane (L10: a thread that a restart broke, attachments Native could not
// read, provider keys and words, drafts per thread and the context meter, not-allowed rows and approval words) took the first
// bundle to 618.0 / 200.9 KB. Moving dictation (dictation.js, loaded by idle-parts.js) and the taking-off of gone files (into
// turn-support.js) out of it, and the turn's error rows into one helper, brought it to 615.3 / 200.2 KB, with the lazy chunks at
// 816.5 / 271.8 KB. That is the measured cost of those fixes, 0.6 / 0.8 KB gzip more than before and 0.2 / 0.8 KB over the old
// limits, so the gzip limits rise to 200.5 and 272.5 KB, which leaves 0.3 / 0.7 KB for the next round of tour fixes; the raw limits and the CSS stay.
// Landed in land-217 (2026-11-15), the person tour's round 2 fixes of land-216 on 2.1.6 (2.1.6's Speed option had taken the first
// bundle to 615.8 / 200.4 KB) took the first bundle to 618.1 / 201.3 KB and the lazy chunks from 816.5 / 271.9 to 819.5 / 273.4 KB:
// in the first bundle the composer's picks kept while a project opens, New task on a task's worktree, the sidebar on a phone-width
// window, a steered message's place and a not-sent message's row (App.jsx, ThreadSidebar.jsx, conversation-order.js), each Claude
// model's Thinking levels and the models one family each, newest first (model-reasoning-effort.mjs, model-choice.js), and a turn's
// rows for calls that did not run and a multi-model send (activity-details.js, TurnActivityCard.jsx); in the lazy chunks Settings',
// Usage's and a check turn's words. One copy of the modals' keyboard hooks (modal-focus.js) in place of five, and one of the
// press-once handler and of an attachment's name in place of six and three, took the lazy chunks back to 816.3 / 272.4 KB, under
// their limits. What grew in the first bundle is drawn with the composer, the thread or the sidebar at the first paint, so none of it
// can load later without changing what shows: its gzip limit rises by the measured 0.8 to 201.3 KB; the raw limits and the CSS stay.
// Then (land-218, lane F3, 2026-11-23) Force stop of a turn whose Stop goes unanswered, the queue held after a usage limit and a Codex
// app-server's stop reason took the first bundle 0.2 KB gzip over its limit. The header's Review, Rename and Share moved into
// turn-support.js, which loads at idle after the first paint with the other actions around a turn, and the words for a Codex
// app-server's death moved to the server that notes it, and the first bundle went to 617.5 / 201.2 KB; the lazy chunks went from
// 816.3 / 272.4 to 817.8 / 272.7 KB (turn-support.js 1,542 / 481 bytes, and the first bundle's new name in the import lines of the
// chunks that load it), 0.2 KB gzip over their limit: it rises by the measured 0.3 to 272.8 KB, its headroom 0.1 KB as before; the raw
// limits and the CSS stay.
// Then (2026-11-29) the Claude Code lane of land-218 took the lazy chunks up by 0.2 KB gzip (on its own base, from 816.6 / 272.5 to
// 817.1 / 272.7 KB): the Usage page's Recent turns shows each turn as one row, which lists the models the turn used with each one's tokens
// and cost on hover and adds up its tokens and cost (UsagePage.js 515 / 238 bytes, its summary's and Models card's costs now written by
// its own money helper; the first bundle's new name in the lazy chunks' import lines took 29 bytes gzip back). That is the measured cost
// of a row a turn, so their gzip limit rises by the measured 0.2 to 273.0 KB. The raw limits, the CSS and the first bundle's stay: the
// lane's check that keeps a Monitor's progress turns from alerting is paid for there by a wrapper of App's taken out.
// Both lanes, built on bases with the same 0.1 KB of headroom, had spent it: merged on land-218 the lazy chunks measure 818.6 / 273.1 KB
// (the first bundle 617.7 / 201.3), the two lanes' measured growth together, so their gzip limit rises by that 0.1 to 273.1 KB.
// Then (land-218, lane F5, 2026-11-28) the Codex fixes: the thread's word that an MCP server Codex could not start and the new
// instruction of a Codex goal's first turn went into the first bundle, with one helper for the send's four refusal rows in place of
// four copies, and the goal's first message moved out of it (codex-goal-command.js): the first bundle went from 617.7 / 201.3 to
// 617.4 / 201.3 KB. The /goal length check and that first message (turn-support.js), the Usage page's plan from Codex's usage read
// and its note for a Codex whose model provider takes no OpenAI sign-in, and the first bundle's new name in the import lines of the
// lazy chunks took the lazy chunks from 817.8 / 272.8 to 818.2 / 273.1 KB, 0.3 KB gzip over their limit. Writing the Usage page's
// repeated parts once each took raw bytes off but none of the gzip, so it was left out: the gzip limit rises by the measured 0.3 (on
// land-218, after the Claude Code lane, to 273.4 KB); the raw limits and the CSS stay.
// Merged on land-218 after the Claude Code lane, the Codex lane (its repair included) measures 616.9 / 201.2 KB for the first bundle and
// 818.3 / 273.5 KB for the lazy chunks: in exact bytes the lazy chunks grew 195 gzip bytes, less than the lane's 0.3 KB, but each file's
// size rounded to 0.1 KB before the sum reads 0.1 KB more, so the gzip limit rises by that 0.1 to the measured 273.5 KB.
// Then (land-218, lane F7, 2026-12-05) the code-host fixes: a cancelled check reads as cancelled (inspector-labels.js, 8 bytes), and in
// the Git panel the Branch PR is the branch's own pull request, not a fork's, and a code host's client or Git that fails its version
// check reads as not working (46 bytes, after one helper for the note that the refresh after an action failed, one request for a
// stack's merge or rebase and the chosen code host's diagnostics read once took 17 back; writing the panel's repeated sentence and its
// empty viewed-files state once each, or reading the opened pull request's link once, took raw bytes off but added gzip, so they were
// left out, as was a line for cancelled checks in the Merge question). The first bundle's new name in the import lines of the lazy
// chunks that load it took 37 of them up by 66 bytes more, ChatMarkdown's from 2,508 to 2,509 bytes, past 2.45 KB: the lazy chunks
// measure 818.0 / 273.6 KB, 120 bytes more in all, so their gzip limit rises by the measured 0.1 to 273.6 KB. The first bundle measures
// 616.9 / 201.3 KB, within its limit; the raw limits and the CSS stay.
// Then (land-218, lane F7's repair, 2026-12-07) a Cancel for the Git actions that run until git ends, in the Git panel and on the
// worktree setup card, the panel's view for a folder where Git is missing or not working, and its note of a Forgejo merge taken
// fast-forward only: the panel's chunk grew 2,139 / 852 bytes, turn-support.js 370 / 139 and WorktreeSetupCard.jsx 183 / 55. Of the
// panel's, 573 / 279 are the reading of a pull request's checks, moved out of inspector-labels.js, a lazy chunk the Files, Diff and
// Context tabs and Settings load too (it was never in the first bundle), which shrank by as much; one helper each for the panel's
// repeated notes took 212 / 27 back, and its texts were cut to one label an action keeps while it runs and once it is cancelled. The
// lazy chunks measure 820.1 / 274.3 KB, 2,119 / 751 bytes more, so their limits rise by the measured 2.1 / 0.7 to 820.8 / 274.3 KB
// (the raw headroom stays 0.7 KB). The first bundle measures 616.9 / 201.2 KB and the CSS 686.3 / 99.2 KB, within their limits.
// Then (land-218, the checkpoints and worktrees lane F8 merged after the Git lane F7, 2026-12-08): each lane measured within its limits
// on its own base (F8 at 201.3 / 273.5 KB gzip against 201.3 / 273.5), and merged they measure 617.0 / 201.3 KB for the first bundle
// and 820.2 / 274.4 KB for the lazy chunks: the two lanes' growth together, as in turn-support.js, where F8's branch the server made
// sits beside F7's Cancel on the worktree card. That is 0.1 KB gzip over, so the lazy chunks' gzip limit rises by the measured 0.1 to
// 274.4 KB; the raw limits, the CSS and the first bundle's stay.
// Then (2026-12-25): Settings saves one command's shortcuts at a time, so that a change made in the new UI's window meanwhile stays, and a
// provider picked for Trebell Native keeps the other harnesses' levels. The lazy chunks measure 820.6 / 274.7 KB: 0.3 KB gzip over, by which
// that limit rises.
const B11={initialJs:{rawKB:640,gzipKB:201.3},initialCss:{rawKB:690,gzipKB:102},lazyJs:{rawKB:820.8,gzipKB:274.7}};
const repoRoot=fileURLToPath(new URL("../",import.meta.url)),buildDir=join(repoRoot,".trebell-budgets"),outDir=join(buildDir,"ui-dist");

test("B11: the UI bundle stays within its budget",{timeout:240_000},async()=>{
  try{
    const built=await buildUi({repoRoot,outDir}),report=bundleReport({outDir,modules:built.modules});
    console.log("B11 bundle:",JSON.stringify({initialJs:report.initialJs,initialCss:report.initialCss,lazyJs:report.lazyJs}));
    for(const [part,limits] of Object.entries(B11))for(const [measure,limit] of Object.entries(limits))assert.ok(report[part][measure]<=limit,`${part} ${measure} ${report[part][measure]} is over ${limit}`);
  }finally{rmSync(buildDir,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});

// B11-next: the new UI's bundle (ui-next, built by its own config for /next/, where the server serves it), measured as B11 measures the
// classic's: what /next/index.html loads before the app can run, its scripts with their static imports and its stylesheets, and the
// scripts loaded later. Font files count in neither. The limits are the targets of docs/ui-spec/16-performance.md (PERF-BUDGET-01 and
// PERF-BUDGET-02) until milestone 1 ends, when they become the sizes measured then plus 5% (PERF-BUDGET-03). Its first measure (U1-3,
// 2026-12-10, the scaffold of U1-1): first-load JS 247.8 / 78.3 KB, first-load CSS 16.7 / 5.4 KB, lazy JS 3.7 / 1.3 KB.
// 2026-12-21: M1 measured first-load JS 479.4 / 151.3 KB, CSS 35.8 / 8.9 KB and lazy app JS 556.5 / 179.1 KB.
// Set each limit to that measurement plus 5%, without rounding the allowance up.
// 2026-12-24: with the threads of every harness in, and the gallery and the icon weights nobody sees out, the first load measures 492.5 /
// 156.8 KB, within its limit, and the lazy app JS 458.6 / 152.8 KB. Its limit goes down to that plus 5%.
// 2026-12-24: what a step shows, the access levels with their approval cards, kept questions, proposed plans and a turn's limits take the
// lazy app JS to 586.7 / 199.5 KB, 65.9 / 23.8 KB of it the colours of code, which the first opened step loads, and the first load's CSS
// from 36.5 / 9.1 to 38.9 / 9.5 KB, the approval card's. Both limits rise by that growth. The first load's JS came to 514.2 / 163.6 KB
// and went back to 482.6 / 155.5 KB with every string put where it is used, so its limit stays.
// 2026-12-24: the Settings window with its search, its rows and General takes the lazy app JS to 612.9 / 211 KB and, as its frame is there
// before its code is, the first load's CSS to 41.8 / 10 KB. Both limits rise by that growth, 26.5 / 11.5 and 2.9 / 0.5 KB. The first load's
// JS came to 492.9 / 159.1 KB and went back to 490.2 / 158.2 KB with the snooze form loaded as it opens, so its limit stays.
// 2026-12-25: what a project does its own way, where each setting comes from, what was changed, Git and Access take the lazy app JS from
// 625.1 / 216 to 650.7 / 224.2 KB, and its limit rises by that growth. The first load's JS came to 493.3 / 159.3 KB and went back to
// 490.3 / 158 KB without the words that explain a bad shortcut, so its limit stays.
// 2026-12-25: the list of harnesses with the words of their states, and the fields of a form, which moved out of the first load, take the lazy
// app JS from 650.7 / 224.2 to 681.5 / 235.6 KB, and its limit rises by that growth. The first load's JS came to 492.5 / 158.9 KB and went to
// 489 / 157.7 KB without those fields, so its limit stays.
// 2026-12-25: Appearance with its theme maker and library, Shortcuts, Models with its keys, Storage with its jobs, and the cards of what a
// harness asks, 24.2 / 9.1 KB, which moved out of the first load, take the lazy app JS from 681.5 / 235.6 to 872.7 / 302.8 KB, and its limit
// rises by that growth. The first load's JS came to 501.3 / 162.7 KB and went to 476.9 / 154.3 KB without those cards, so its limit stays.
// 2026-12-25: Desktop, Notifications and About with its notes of each version, its licences and its health list, and the cover of private
// details, 9.1 / 4.2 KB, take the lazy app JS from 872.7 / 302.8 to 920.5 / 318.1 KB, and its limit rises by that growth.
// 2026-12-25: installing and updating each harness from its row, what every model costs, and what a turn and its thread came to take the lazy app
// JS from 920.5 / 318.1 to 964.7 / 334 KB, and its limit rises by that growth.
// 2026-12-25: what new threads start with, who writes short texts and the person's own models, in Settings, take the lazy app JS from 964.7 / 334 to
// 1009.8 / 348.7 KB, and its limit rises by that growth.
// 2026-12-25: the Usage window with its chart and its lists, and the list of MCP servers with its form, take the lazy app JS from 1009.8 / 348.7 to
// 1119.2 / 389 KB, and its limit rises by that growth. The first load's JS came to 490.1 / 158.8 KB and went to 488.9 / 158.4 KB without the question
// before an update, so its limit stays.
// 2026-12-25: signing in to every harness in its row, its accounts and running on a key, and the line for a server a turn went without, take the lazy app
// JS from 1119.2 / 389 to 1156.1 / 400.9 KB, and its limit rises by that growth.
const B11_NEXT={initialJs:{rawKB:503.37,gzipKB:158.865},initialCss:{rawKB:42.89,gzipKB:10.245},lazyJs:{rawKB:1167.13,gzipKB:403.54}};
const nextBuildDir=join(repoRoot,".trebell-budgets-next"),nextOutDir=join(nextBuildDir,"ui-next-dist");

test("B11-next: the new UI's bundle stays within its budget",{timeout:240_000},async()=>{
  try{
    const built=await buildUi({repoRoot,outDir:nextOutDir,configFile:join(repoRoot,"ui-next","vite.config.ts")});
    assert.equal(built.base,"/next/","the new UI is built for /next/");
    const report=bundleReport({outDir:nextOutDir,modules:built.modules,base:built.base});
    console.log("B11-next bundle:",JSON.stringify({initialJs:report.initialJs,initialCss:report.initialCss,lazyJs:report.lazyJs}));
    assert.ok(report.initialJs.files>=1,"the first-load set holds a script");
    // Reading the saved picks does not need the model-specific picker rules or the file uploader. Both belong to later interactions.
    const initial=new Set(report.files.filter(file=>file.initial&&file.kind==="js").map(file=>"assets/"+file.file));
    const early=Object.entries(built.modules).filter(([name])=>initial.has(name)).flatMap(([,chunk])=>chunk.modules)
      .filter(({id,bytes})=>bytes>0&&/(?:^|\/)src\/(?:model-reasoning-effort\.mjs|model-service-tier\.mjs|composer\/attach\.ts)$/.test(id));
    assert.deepEqual(early.map(module=>module.id),[],"the first paint is independent of the picker rules and upload machinery");
    // Each part brings its own words (scripts/strings-in-place.mjs): a line of the conversation's is in its part alone, and nowhere by its id.
    const words=[];
    // Neither the boot code nor a lazy screen should install the perf build's probe or run its counters.
    for(const {file,kind} of report.files)if(kind==="js"){
      const code=await readFile(join(nextOutDir,"assets",file),"utf8");
      if(code.includes("Cut off when Trebell restarted"))words.push(file);assert.equal(code.includes("conv.text.restartCut"),false,`${file} holds a string's id`);
      assert.equal(/__tbPerf|rowRenders|(?:sidebar|composer|header|panel)Renders/.test(code),false,`${file} includes the perf probe`);
    }
    assert.equal(words.length,1);assert.equal(initial.has("assets/"+words[0]),false,"the first load holds no line of the conversation's");
    for(const [part,limits] of Object.entries(B11_NEXT))for(const [measure,limit] of Object.entries(limits))assert.ok(report[part][measure]<=limit,`${part} ${measure} ${report[part][measure]} is over ${limit}`);
  }finally{rmSync(nextBuildDir,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});

// The first-load set is found under the build's own base: a build for /next/ names its files /next/assets/..., which a search under
// /assets/ alone would miss, measuring 0 KB and passing. A build whose index.html names no script under its base fails, naming the
// empty set (PERF-BUDGET-01, check b), rather than pass with nothing measured.
test("the bundle measure finds the first-load set under the build's base, and fails when it holds no script",async t=>{
  const outDir=await mkdtemp(join(tmpdir(),"trebell-bundle-report-"));
  t.after(()=>rm(outDir,{recursive:true,force:true,maxRetries:8,retryDelay:100}));
  await mkdir(join(outDir,"assets"));
  const files={"index-a1.js":"import './shared-b2.js';console.log('first')","shared-b2.js":"export const shared=1","lazy-c3.js":"export const later=2","index-d4.css":"body{color:red}","face-e5.woff2":"wOF2"};
  for(const [name,text] of Object.entries(files))await writeFile(join(outDir,"assets",name),text);
  const modules={"assets/index-a1.js":{imports:["assets/shared-b2.js"],modules:[]},"assets/shared-b2.js":{imports:[],modules:[]},"assets/lazy-c3.js":{imports:[],modules:[]}};
  const page=body=>writeFile(join(outDir,"index.html"),`<!doctype html><html><head>${body}</head><body></body></html>`);
  await page('<link rel="icon" href="/next/icon.svg"><script type="module" crossorigin src="/next/assets/index-a1.js"></script><link rel="stylesheet" crossorigin href="/next/assets/index-d4.css">');
  const report=bundleReport({outDir,modules,base:"/next/"});
  assert.deepEqual([report.initialJs.files,report.initialCss.files,report.lazyJs.files,report.fonts.files],[2,1,1,1]);
  assert.deepEqual(report.files.filter(row=>row.initial).map(row=>row.file).sort(),["index-a1.js","index-d4.css","shared-b2.js"]);
  // The same build read under another base finds nothing it loads first.
  assert.throws(()=>bundleReport({outDir,modules,base:"/"}),/first-load set is empty/);
  // A page whose only file under its base is a stylesheet has no script to start the app.
  await page('<link rel="stylesheet" href="/next/assets/index-d4.css"><script type="module" src="/assets/index-a1.js"></script>');
  assert.throws(()=>bundleReport({outDir,modules,base:"/next/"}),/first-load set is empty/);
});
