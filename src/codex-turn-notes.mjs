import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const require=createRequire(import.meta.url);
function databaseSync(){try{return require("node:sqlite").DatabaseSync}catch{return null}}

// What a thread keeps: enough for every turn a person scrolls back to, and bounded.
const TURNS_KEPT=400;

/**
 * What Trebell knows of a Codex turn that Codex does not store with it (docs/ui-spec/15-wire.md WIRE-CODEX-01): the model and the access
 * level it ran with, its plan, its notices and its last usage. Codex keeps its own threads, so these live in a table of their own in
 * the stored threads' database (path), by thread and turn. Without sqlite or a path they last for this run of the server.
 */
export class CodexTurnNotes{
  #path;#DatabaseSync;#ready=false;#threads=new Map();
  constructor(path){this.#path=path?String(path):null;this.#DatabaseSync=this.#path?databaseSync():null}
  #withDb(fn){
    if(!this.#DatabaseSync)return null;
    try{
      if(!this.#ready)mkdirSync(dirname(this.#path),{recursive:true});
      const db=new this.#DatabaseSync(this.#path);
      try{
        db.exec("PRAGMA busy_timeout=5000;");
        if(!this.#ready){db.exec("CREATE TABLE IF NOT EXISTS codex_turn_notes (thread_id TEXT NOT NULL,turn_id TEXT NOT NULL,at_ms INTEGER NOT NULL,payload_json TEXT NOT NULL,PRIMARY KEY(thread_id,turn_id)) WITHOUT ROWID;");this.#ready=true}
        return fn(db);
      }finally{db.close()}
    // A note that cannot be kept costs a plan or a model name after a restart, never the turn itself.
    }catch{return null}
  }
  // A thread's notes are read once, when it is first asked for.
  #of(threadId){
    const id=String(threadId);let turns=this.#threads.get(id);if(turns)return turns;
    turns=new Map();
    for(const row of this.#withDb(db=>db.prepare("SELECT turn_id,payload_json FROM codex_turn_notes WHERE thread_id=? ORDER BY at_ms").all(id))||[])try{turns.set(String(row.turn_id),JSON.parse(row.payload_json))}catch{}
    this.#threads.set(id,turns);if(this.#threads.size>64)this.#threads.delete(this.#threads.keys().next().value);
    return turns;
  }
  /** The turn's notes, or null for none. */
  get(threadId,turnId){return this.#of(threadId).get(String(turnId))||null}
  /** The newest notes of the thread that hold the field, or null. */
  latest(threadId,field){return [...this.#of(threadId).values()].findLast(note=>note[field]!=null)?.[field]??null}
  keep(threadId,turnId,patch){
    const id=String(threadId),turn=String(turnId),turns=this.#of(id),next={...turns.get(turn),...patch},at=Date.now();
    turns.set(turn,next);const old=turns.size>TURNS_KEPT?turns.keys().next().value:null;if(old!==null)turns.delete(old);
    this.#withDb(db=>{
      // The place among the thread's turns stays the first note's.
      db.prepare("INSERT INTO codex_turn_notes(thread_id,turn_id,at_ms,payload_json) VALUES(?,?,?,?) ON CONFLICT(thread_id,turn_id) DO UPDATE SET payload_json=excluded.payload_json").run(id,turn,at,JSON.stringify(next));
      if(old!==null)db.prepare("DELETE FROM codex_turn_notes WHERE thread_id=? AND turn_id=?").run(id,old);
    });
    return next;
  }
  /** A thread that is gone keeps none. */
  forget(threadId){const id=String(threadId);this.#threads.delete(id);this.#withDb(db=>db.prepare("DELETE FROM codex_turn_notes WHERE thread_id=?").run(id))}
}
