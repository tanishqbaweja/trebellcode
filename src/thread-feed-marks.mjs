import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const require=createRequire(import.meta.url);
function databaseSync(){try{return require("node:sqlite").DatabaseSync}catch{return null}}

/**
 * The thread feed's own marks (docs/ui-spec/15-wire.md WIRE-FEED-03, WIRE-FEED-04): when the new UI last showed each thread (its seen time)
 * and the feed's baseline, the moment the server first answered trebell/threads/list on this Trebell home, which never moves once kept.
 * Beside them, for a thread whose last turns only answered the progress of work still running (progress wakes, src/thread-feed.mjs wake),
 * the last and the first of those turns, so that its record shows the end of the turn before them, after a restart too.
 * They live in tables of their own in the stored threads' database (path, trebell.sqlite), apart from each thread's meta record and its
 * stored turns: a seen mark changes nothing a classic window reads, and no thread moves in the catalog's order for it.
 * Every mark is read once, when the feed first needs one, and kept in memory; each write goes to sqlite at once, on a connection of its
 * own that it closes, so the file is not held open between the rare writes. Without sqlite or a path the marks live in memory only.
 */
export class ThreadFeedMarks{
  #path;#DatabaseSync;#loaded=false;#seen=new Map();#wakes=new Map();#baseline=null;
  constructor(path){this.#path=path?String(path):null;this.#DatabaseSync=this.#path?databaseSync():null}
  #withDb(fn){
    const db=new this.#DatabaseSync(this.#path);
    try{db.exec("PRAGMA busy_timeout=5000;");return fn(db)}finally{db.close()}
  }
  #load(){
    if(this.#loaded)return;this.#loaded=true;
    if(!this.#DatabaseSync)return;
    try{
      mkdirSync(dirname(this.#path),{recursive:true});
      this.#withDb(db=>{
        db.exec("CREATE TABLE IF NOT EXISTS thread_feed_seen (thread_id TEXT PRIMARY KEY,seen_at_ms INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS thread_feed_meta (key TEXT PRIMARY KEY,value TEXT NOT NULL);CREATE TABLE IF NOT EXISTS thread_feed_wakes (thread_id TEXT PRIMARY KEY,turn_id TEXT NOT NULL,first_turn_id TEXT NOT NULL);");
        for(const row of db.prepare("SELECT thread_id,seen_at_ms FROM thread_feed_seen").all())this.#seen.set(String(row.thread_id),Number(row.seen_at_ms));
        for(const row of db.prepare("SELECT thread_id,turn_id,first_turn_id FROM thread_feed_wakes").all())this.#wakes.set(String(row.thread_id),{turnId:String(row.turn_id),firstTurnId:String(row.first_turn_id)});
        const baseline=Number(db.prepare("SELECT value FROM thread_feed_meta WHERE key='baseline_ms'").get()?.value);
        this.#baseline=Number.isFinite(baseline)&&baseline>0?baseline:null;
      });
    }catch{this.#DatabaseSync=null}
  }
  // A write that fails leaves the mark in memory for this run: a seen mark lost to a locked file costs a finished mark that shows again
  // after a restart, which is better than refusing the person's view.
  #write(sql,...args){if(!this.#DatabaseSync)return;try{this.#withDb(db=>db.prepare(sql).run(...args))}catch{}}
  /** The feed's baseline in milliseconds, or null before the server first answered the feed's list. */
  baseline(){this.#load();return this.#baseline}
  /** Keeps ms as the baseline unless one is kept already, and gives the baseline kept. */
  keepBaseline(ms){
    this.#load();if(this.#baseline!=null)return this.#baseline;
    this.#baseline=Number(ms);this.#write("INSERT INTO thread_feed_meta(key,value) VALUES('baseline_ms',?) ON CONFLICT(key) DO NOTHING",String(this.#baseline));
    return this.#baseline;
  }
  /** When the new UI last showed the thread, in milliseconds, or null for a thread it never showed. */
  seenAt(threadId){this.#load();return this.#seen.get(String(threadId))??null}
  markSeen(threadId,ms){
    this.#load();const id=String(threadId),at=Number(ms);this.#seen.set(id,at);
    this.#write("INSERT INTO thread_feed_seen(thread_id,seen_at_ms) VALUES(?,?) ON CONFLICT(thread_id) DO UPDATE SET seen_at_ms=excluded.seen_at_ms",id,at);
  }
  /** The thread's last run of progress wakes, {turnId, firstTurnId} (its last turn and the first of them), or null for none kept. */
  wakeOf(threadId){this.#load();return this.#wakes.get(String(threadId))??null}
  keepWake(threadId,turnId,firstTurnId){
    this.#load();const id=String(threadId),wake={turnId:String(turnId),firstTurnId:String(firstTurnId)};this.#wakes.set(id,wake);
    this.#write("INSERT INTO thread_feed_wakes(thread_id,turn_id,first_turn_id) VALUES(?,?,?) ON CONFLICT(thread_id) DO UPDATE SET turn_id=excluded.turn_id,first_turn_id=excluded.first_turn_id",id,wake.turnId,wake.firstTurnId);
  }
  /** A thread that is gone keeps no mark. */
  forget(threadId){
    this.#load();const id=String(threadId);
    if(this.#seen.delete(id))this.#write("DELETE FROM thread_feed_seen WHERE thread_id=?",id);
    if(this.#wakes.delete(id))this.#write("DELETE FROM thread_feed_wakes WHERE thread_id=?",id);
  }
}
