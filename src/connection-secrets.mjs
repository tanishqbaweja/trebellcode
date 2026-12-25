import { join } from "node:path";
import { readJsonObjectFile, writeJsonFile } from "./json-file.mjs";
import { trebellHome } from "./paths.mjs";

// The secrets of the person's connections (docs/ui-spec/18-connections.md CONNECT-KEYS-01, S3-44), by the id of the server each is for:
// {"mcp-3f0c": {"FILES_TOKEN": "…"}}. They are kept in connection-secrets.json as the providers' keys are in provider-secrets.json: a file the
// person alone can read, and never written over while it cannot be read, so no secret in it is lost. No answer, log or settings file holds one.

const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);

export class ConnectionSecrets{
  #kept;
  constructor({env=process.env,log=text=>console.error(text)}={}){
    this.path=join(trebellHome(env),"connection-secrets.json");const file=readJsonObjectFile(this.path);
    this.#kept=file.value;this.reason=file.unreadable??null;
    if(this.reason)log(`Trebell could not read the secrets saved in ${this.path} (${this.reason}). It saves no secret over that file until it starts again.`);
  }
  /** Why no secret can be saved, in words that name the file, or null while one can. */
  get unreadable(){return this.reason&&`Trebell Code could not read the secrets it saved in ${this.path} (${this.reason}), so it saves none over them. Fix or remove that file, then restart Trebell Code.`}
  /** A server's secrets by their names. Only what starts the server may read them. */
  of(id){return Object.hasOwn(this.#kept,id)&&record(this.#kept[id])?{...this.#kept[id]}:{}}
  has(id,name){return typeof this.of(id)[name]==="string"&&this.of(id)[name]!==""}
  /** Saves a server's secrets: those given over the ones it has, of which only the names listed stay. */
  keep(id,given,names){
    const next=Object.fromEntries(Object.entries({...this.of(id),...given}).filter(([name,value])=>names.includes(name)&&typeof value==="string"&&value!==""));
    if(JSON.stringify(next)!==JSON.stringify(this.of(id)))this.#write(id,Object.keys(next).length?next:null);
  }
  drop(id){if(Object.hasOwn(this.#kept,id))this.#write(id,null)}
  /** Drops the secrets of every server but these. */
  only(ids){for(const id of Object.keys(this.#kept))if(!ids.has(id))this.drop(id)}
  #write(id,secrets){
    if(this.unreadable)throw Object.assign(new Error(this.unreadable),{code:"keys-unreadable"});
    const next={...this.#kept};if(secrets)next[id]=secrets;else delete next[id];
    writeJsonFile(this.path,next,{mode:0o600});this.#kept=next;
  }
}
