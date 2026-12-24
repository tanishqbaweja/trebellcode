import { readableTextNote } from "../../src/attachment-line.mjs";
import { turnInput } from "../../src/turn-start-params.mjs";

// Codex turn options, input and errors, as Codex's app-server takes and sends them. What the server reads too is in
// src/codex-messages.mjs.
export { codexErrorNotice, codexErrorVariant, codexRetryCount, codexThreadSettings, codexTurnFailure, splitCodexAttachmentText } from "../../src/codex-messages.mjs";

// The effort and tier a Codex turn sends and the composer shows are worked out with the rest of a message's parameters
// (codexModelChoices, src/turn-start-params.mjs), which the new UI and the server's submit share.
export { codexModelChoices } from "../../src/turn-start-params.mjs";

// The longest text a Codex turn sends, the composer's limit on the typed text (App.jsx MAX_COMPOSER_CHARS). Codex itself takes up
// to 1,048,576 characters (MAX_USER_INPUT_TEXT_CHARS, codex-rs/protocol/src/user_input.rs), so the composer's limit is the one
// that binds.
export const CODEX_MAX_INPUT_CHARS=200_000;

// ---- Attachments
// What the GUI server's check of a message's files answered for each attached Word, Excel or other document: the file Trebell
// extracted its text to (textPath, src/document-text.mjs). A file the check names without one is forgotten.
const textFiles=new Map();
export function noteDocumentTexts(files){
  for(const file of Array.isArray(files)?files:[]){
    if(!file?.path)continue;
    if(file.textPath)textFiles.set(String(file.path),String(file.textPath));
    else textFiles.delete(String(file.path));
  }
}
export function documentTextPath(path){return textFiles.get(String(path))??null}
// What follows a document's path where a message lists its files (an answer to a question), else nothing.
export function documentTextNote(path){return readableTextNote(documentTextPath(path))}

// A Codex turn's input as a message's input is built for every harness (turnInput, src/turn-start-params.mjs, which says its
// shape): Codex opens an attached file from the path its message names, and a document's line also names the file its text was
// extracted to, as the GUI server's check of the message's files answered here (documentTextPath).
export function codexTurnInput(text,paths=[],{displayName,textPath=documentTextPath}={}){return turnInput("codex",text,paths,{displayName,textPath})}

const GOAL_STATUS_LABELS={active:"active",paused:"paused",blocked:"blocked",usageLimited:"usage limited",budgetLimited:"budget limited",complete:"complete"};
export function codexGoalStatusLabel(status){return GOAL_STATUS_LABELS[status]||String(status||"")}
// The line that says what goal a Codex thread has: the note /goal leaves, and the notification when Codex ends an active goal.
export function codexGoalLine(goal){
  const objective=goal?.objective;
  if(!objective)return "This thread has no goal.";
  return `Goal ${codexGoalStatusLabel(goal.status)}: ${objective}`;
}
// A Codex without goals (an app-server from before them) refuses thread/goal/* as a method it does not have: "Invalid request:
// unknown variant `thread/goal/get`, expected one of …", as Codex refuses any method it lacks, or JSON-RPC's Method not found.
export function codexGoalsMissing(error){
  return /method not found|unknown variant `?thread\/goal/i.test(error?.message);
}
