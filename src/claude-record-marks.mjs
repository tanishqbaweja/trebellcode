import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const require=createRequire(import.meta.url);
function databaseSync(){try{return require("node:sqlite").DatabaseSync}catch{return null}}

/**
 * What each Claude Code thread saw of its conversation as Claude Code keeps it (docs/ui-spec/15-wire.md WIRE-CLAUDE-02, claude-sessions.mjs). It
 * is the server's own note: it lives in a table of its own in the stored threads' database (path, trebell.sqlite), apart from the thread's
 * record, so no window reads it and no thread moves in a list for it. Every note is read once, when one is first asked for, and kept in
 * memory; each write goes to sqlite at once, on a connection it closes. Without sqlite or a path the notes live in memory only.
 */
export class ClaudeRecordMarks{
  #path;#DatabaseSync;#notes=null;
  constructor(path){this.#path=path?String(path):null;this.#DatabaseSync=this.#path?databaseSync():null}
  // A note that cannot be read or written costs one full look at a conversation, never the thread.
  #withDb(fn){
    if(!this.#DatabaseSync)return;
    try{const db=new this.#DatabaseSync(this.#path);try{db.exec("PRAGMA busy_timeout=5000;CREATE TABLE IF NOT EXISTS claude_records (thread_id TEXT PRIMARY KEY,note TEXT NOT NULL)");fn(db)}finally{db.close()}}catch{}
  }
  #load(){
    if(this.#notes)return this.#notes;
    this.#notes=new Map();if(this.#path)try{mkdirSync(dirname(this.#path),{recursive:true})}catch{}
    this.#withDb(db=>{for(const row of db.prepare("SELECT thread_id,note FROM claude_records").all())this.#notes.set(String(row.thread_id),JSON.parse(row.note))});
    return this.#notes;
  }
  /** The thread's note, or null for none. */
  of(threadId){return this.#load().get(String(threadId))??null}
  keep(threadId,note){
    const id=String(threadId);this.#load().set(id,note);
    this.#withDb(db=>db.prepare("INSERT INTO claude_records(thread_id,note) VALUES(?,?) ON CONFLICT(thread_id) DO UPDATE SET note=excluded.note").run(id,JSON.stringify(note)));
  }
  /** A thread that is gone keeps no note. */
  forget(threadId){const id=String(threadId);if(this.#load().delete(id))this.#withDb(db=>db.prepare("DELETE FROM claude_records WHERE thread_id=?").run(id))}
}
