// Trebell Native's context window of each provider's model, as the provider's model list gives it, for a turn to start with
// (agent-relay's nativeModelContextWindow). The windows come with each catalog the app reads (remember), and a turn whose model has
// none asks the provider's list itself (resolve). A model whose list gives no window (Meta's list names none) is kept as unknown for
// UNKNOWN_WINDOW_MS: every turn on it read the whole list again before its first request, about 0.4 s each, to learn nothing new.
// The next catalog read, which the composer makes, says again. Turns at once share one read; a read that fails keeps nothing.
import { modelContextWindowFromMetadata, modelContextWindowKey } from "./model-context-window.mjs";

// Trebell's own hour, as an ACP harness's model list is kept.
export const UNKNOWN_WINDOW_MS=60*60_000;

// models(provider): the provider's catalog ({metadata:[{id, ...}]}). defaultProvider(): the provider a turn that names none runs on.
export function nativeContextWindows({models,defaultProvider=()=>null,now=Date.now,unknownMs=UNKNOWN_WINDOW_MS}={}){
  const sizes=new Map(),unknown=new Map(),reads=new Map();
  function remember(rows,provider){
    for(const row of rows||[]){
      const key=modelContextWindowKey(row?.provider||provider,row?.id),size=modelContextWindowFromMetadata(row);
      if(size){sizes.set(key,size);unknown.delete(key)}else unknown.set(key,now());
    }
  }
  async function resolve({provider,model}={}){
    const providerId=provider||defaultProvider(),key=modelContextWindowKey(providerId,model);
    if(sizes.has(key))return sizes.get(key);
    if(!model||now()-(unknown.get(key)??Number.NEGATIVE_INFINITY)<unknownMs)return null;
    let read=reads.get(providerId);
    if(!read){
      read=Promise.resolve().then(()=>models(providerId)).then(result=>remember(result?.metadata||[],providerId)).finally(()=>reads.delete(providerId));
      reads.set(providerId,read);
    }
    await read;
    // A model the list leaves out has no window there either.
    if(!sizes.has(key))unknown.set(key,now());
    return sizes.get(key)||null;
  }
  return {remember,resolve};
}
