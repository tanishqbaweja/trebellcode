import { homedir } from "node:os";
import { win32 } from "node:path";
import { ADDRESS_USER, FLAG_VALUE, isPairingLink, MASK, NAMED_SECRET, PEOPLE_SHAPES, replaceWebAddresses, SECRET_FLAGS } from "./people-secrets.mjs";

const SECRET_ENV_KEY=/(?:^|_)(?:api_?key|token|secret|password|credential|authorization|cookie)(?:$|_)/i;
const SENSITIVE_KEYS=new Set([
  "authorization","apikey","xapikey","cookie","password","secret","accesstoken","refreshtoken","authtoken",
  "bearertoken","credential","credentials","proof","challenge","privatekey","clientsecret",
]);

function normalizedKey(value){return String(value||"").replace(/[^a-z0-9]/gi,"").toLowerCase()}
export function isSecretEnvironmentName(value){return SECRET_ENV_KEY.test(String(value||""))}
export function isSecretCliFlag(value){return SECRET_FLAGS.has(String(value||"").trim().toLowerCase())}
export function isSecretCliArgument(value){return /^--(?:api-key|token|password|secret|credential)(?:=|$)/i.test(String(value||"").trim())}
export function withoutSecretEnvironment(value={}){
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  return Object.fromEntries(Object.entries(value).filter(([key])=>!isSecretEnvironmentName(key)));
}

// Text as Trebell shows, stores or sends it on: without the secrets a harness, an agent or a tool printed in it. A secret value
// becomes MASK, Trebell's one mark for it; an address that is itself the secret (a pairing link) goes whole and its mark says what
// it was. Two sets of shapes: MODEL_SHAPES for any text that can reach a model, which is the default, and PEOPLE_SHAPES, wider, for
// text only a person reads (forPeople), such as an agent's log excerpt (agent-log.mjs), which also hides Google sign-in links.
export { PAIRING_LINK_MARK, replaceWebAddresses } from "./people-secrets.mjs";
const MODEL_PAIRING_MARK="[pairing-url]";

// Whether text already carries a mark that the redaction of text a model reads writes, in any case: [redacted] or [pairing-url].
export function showsRedactionMark(text){return /\[(?:redacted|pairing-url)\]/i.test(String(text??""))}

// ---- Text a model reads ---------------------------------------------------------------------------------------------------
// A tool's result, the error a tool threw and a command a gate quotes can all reach a model. Those are redacted as Trebell 2.1.2
// redacted them, the release Trebell Native was benchmarked with, so the model reads what it read there, mark for mark: hiding more
// would keep from it a credential a task asks it to find or rotate, and a different mark is different text. Each rule below says
// what it takes and how it writes what it took.

// One ASCII character at a time, as these rules read text: a missing character (before the start, after the end) is none of these.
const isLetterOrDigit=character=>character!==undefined&&/^[A-Za-z0-9]$/.test(character);
const isWordCharacter=character=>character==="_"||isLetterOrDigit(character);
const isLetterDigitOrHyphen=character=>character==="-"||isLetterOrDigit(character);
const isWhiteSpace=character=>character!==undefined&&/^\s$/.test(character);
const isPrintedCharacter=character=>character!==undefined&&!isWhiteSpace(character);
// A word starts or ends at `at` when a word character (letter, digit or _) stands on one side of it only.
const wordEdgeAt=(text,at)=>isWordCharacter(text[at-1])!==isWordCharacter(text[at]);
// The characters of a Bearer token here: letters, digits and . _ - + = /.
const isBearerCharacter=character=>isLetterOrDigit(character)||(character!==undefined&&"._-+=/".includes(character));

function skipWhile(text,at,test){
  while(at<text.length&&test(text[at]))at++;
  return at;
}

// Whether text holds `word` (small letters and signs) at `at`, its letters in either case.
function holdsWordAt(text,at,word){
  if(text.length-at<word.length)return false;
  for(let index=0;index<word.length;index++){
    const character=text[at+index];
    if(character!==word[index]&&character!==word[index].toUpperCase())return false;
  }
  return true;
}

// text with the runs that `judge` takes replaced. `finder`, a global pattern, finds where a run could start, in order; `judge`,
// given the text, where the part found starts and ends and the part itself, gives [where the run ends, what to write instead], or
// null to leave it. A start inside a run already replaced is passed over. Each rule reports (start, end, replacement text).
// For a normalized header the optional fourth argument lists the separate edits for reply cuts. A pipe uses the whole run.
function replaceRuns(finder,judge){
  return (text,replaced)=>{
    let shown="",copied=0;
    for(const found of text.matchAll(finder)){
      if(found.index<copied)continue;
      const run=judge(text,found.index,found.index+found[0].length,found[0]);
      if(!run)continue;
      const [stop,replacement,parts]=run;
      replaced?.(found.index,stop,replacement,parts);
      shown+=text.slice(copied,found.index)+replacement;
      copied=stop;
    }
    return copied?shown+text.slice(copied):text;
  };
}

// The word bearer, in any case and starting a word, white space (a line break too), then one or more Bearer characters: all of it
// is written Bearer [redacted].
const hideBearerForModel=replaceRuns(/bearer/gi,(text,start,end)=>{
  if(isWordCharacter(text[start-1]))return null;
  const token=skipWhile(text,end,isWhiteSpace);
  const stop=skipWhile(text,token,isBearerCharacter);
  if(token===end||stop===token)return null;
  return [stop,"Bearer "+MASK,[[end,token," "],[token,stop,MASK]]];
});

// Authorization: (any case, starting a word), white space or none, Basic (any case), white space, then everything up to the next
// white space: all of it is written Authorization: Basic [redacted].
const hideBasicForModel=replaceRuns(/authorization:/gi,(text,start,end)=>{
  if(isWordCharacter(text[start-1]))return null;
  const scheme=skipWhile(text,end,isWhiteSpace);
  if(!holdsWordAt(text,scheme,"basic"))return null;
  const credential=skipWhile(text,scheme+5,isWhiteSpace);
  const stop=skipWhile(text,credential,isPrintedCharacter);
  if(credential===scheme+5||stop===credential)return null;
  return [stop,"Authorization: Basic "+MASK,[[end,scheme," "],[scheme+5,credential," "],[credential,stop,MASK]]];
});

// x-api-key: (any case, starting a word), white space or none, then everything up to the next white space: all of it is written
// x-api-key: [redacted].
const hideApiKeyForModel=replaceRuns(/x-api-key:/gi,(text,start,end)=>{
  if(isWordCharacter(text[start-1]))return null;
  const key=skipWhile(text,end,isWhiteSpace);
  const stop=skipWhile(text,key,isPrintedCharacter);
  if(stop===key)return null;
  return [stop,"x-api-key: "+MASK,[[end,key," "],[key,stop,MASK]]];
});

// Tokens told by their issuer's prefix where a word starts, prefix case as written: sk- then a letter or digit and 7 or more
// letters, digits or -; ghp_ then letters and digits; github_pat_ then letters, digits and _; xox, one letter and - (Slack), then
// letters, digits and -. The token ends where a word does, at the last such place its characters reach (so it may stop before a
// hyphen, or short of a run that goes on with _), and becomes [redacted]; with no such place, nothing goes.
const MODEL_TOKEN_START=/\b(?:sk-|ghp_|github_pat_|xox[A-Za-z]-)/g;
const MODEL_TOKEN_RULES={"sk-":[isLetterDigitOrHyphen,8],"ghp_":[isLetterOrDigit,1],"github_pat_":[isWordCharacter,1]};
const hideIssuedTokensForModel=replaceRuns(MODEL_TOKEN_START,(text,start,end,prefix)=>{
  const [belongs,fewest]=MODEL_TOKEN_RULES[prefix]||[isLetterDigitOrHyphen,1];
  if(prefix==="sk-"&&!isLetterOrDigit(text[end]))return null;
  for(let stop=skipWhile(text,end,belongs);stop>=end+fewest;stop--)if(wordEdgeAt(text,stop))return [stop,MASK];
  return null;
});

// The rules for text a model reads, in 2.1.2's order: a pairing link, which runs to white space and is written [pairing-url]; an
// address's user part; Bearer tokens; Basic credentials; x-api-key values; issued tokens; named secrets; secret flags.
const WHITE_SPACE=/\s/g;
const hideValue=pattern=>(text,replaced)=>text.replace(pattern,(whole,name,sign,at)=>{
  replaced?.(at+name.length+sign.length,at+whole.length,MASK);
  return name+sign+MASK;
});
const MODEL_SHAPES=[
  (text,replaced)=>replaceWebAddresses(text,address=>isPairingLink(address)?MODEL_PAIRING_MARK:null,WHITE_SPACE,replaced),
  (text,replaced)=>text.replace(ADDRESS_USER,(whole,at)=>{
    replaced?.(at+3,at+whole.length-1,MASK);
    return "://"+MASK+"@";
  }),
  hideBearerForModel,
  hideBasicForModel,
  hideApiKeyForModel,
  hideIssuedTokensForModel,
  hideValue(NAMED_SECRET),
  hideValue(FLAG_VALUE),
];

// The home folders text a model reads has written as ~: the environment's HOME, its USERPROFILE and the account's home, each text
// of two characters or more, each once, replaced wherever they appear, in that order.
function modelHomeFolders(environment){
  const folders=[];
  for(const folder of [environment?.HOME,environment?.USERPROFILE,homedir()]){
    // Not text, a single character or none, or a folder listed already: passed over.
    if(typeof folder!=="string"||folder.length<2||folders.includes(folder))continue;
    folders.push(folder);
  }
  return folders;
}

// ---- The environment's secret values and the person's home folders --------------------------------------------------------
// The value of each variable whose name reads as a secret, when it is text of six characters or more (a shorter one could be an
// everyday word). Each value once and the longest first, so that a value which is part of a longer one cannot split the longer one
// before it goes whole; values of the same length keep the environment's order.
function secretValuesIn(environment){
  const named=Object.entries(environment||{}).filter(([name,value])=>typeof value==="string"&&value.length>=6&&isSecretEnvironmentName(name));
  return [...new Set(named.map(([,value])=>value))].sort((first,second)=>second.length-first.length);
}

// A timer and a byte limit are not the end of a value. A known value may still be missing its last characters, an
// address its @, or an issued key enough characters to be recognized. A field such as password= is already masked
// from the first character of its value. Keep the rest of the output, including ordinary unfinished lines, live.
function pendingSecretAt(text,secrets){
  let at=text.length;
  const user=/:\/\/(?<=[a-z][a-z\d+.-]{0,31}:\/\/)[^\s\/@]+$/i.exec(text);
  if(user)at=user.index+3;
  const key=/\bsk-[A-Za-z0-9][A-Za-z0-9-]{0,6}-*$/.exec(text);
  if(key)at=Math.min(at,key.index);
  for(const value of secrets){
    const from=Math.max(0,text.length-value.length+1);
    for(let i=text.indexOf(value[0],from);i>=0&&i<at;i=text.indexOf(value[0],i+1)){
      if(value.startsWith(text.slice(i))){at=i;break}
    }
  }
  return at;
}

// Keep the first replacement whole, extending the hidden interval through any overlapping matches. Unlike a reply
// cut, a command edit covers the entire normalized field, not the separate changes to its blanks and value.
function mergedMasks(ranges){
  const merged=[];
  for(const range of ranges.sort((a,b)=>a.from-b.from||b.to-a.to)){
    const last=merged.at(-1);
    if(!last||range.from>=last.to){merged.push(range);continue}
    last.to=Math.max(last.to,range.to);
    if(range.known)last.known=true;
  }
  return merged;
}

// Match the original text in each view. Replacing a shorter field on one pipe first can erase the only prefix
// that identifies the rest of the value in the joined display.
function commandMasks(text,secrets,partial){
  const ranges=[],add=(from,to,mark)=>ranges.push({from,to,mark});
  for(const value of secrets){
    for(let from=text.indexOf(value);from>=0;from=text.indexOf(value,from+value.length))ranges.push({from,to:from+value.length,mark:MASK,known:true});
  }
  for(const rule of MODEL_SHAPES)rule(text,add);
  const pending=partial?pendingSecretAt(text,secrets):text.length;
  if(pending<text.length)ranges.push({from:pending,to:text.length,mark:MASK,known:true});
  return mergedMasks(ranges);
}

// Map one pipe's ordered matches back to the writes in the display. A match spanning writes leaves the intervening
// lines of the other pipe in place and puts its mark in the write that finished it.
function pipeMasks(writes,ranges,edits,spanning){
  let index=0,base=0;
  for(const {from,to,mark} of ranges){
    while(base+writes[index].text.length<=from)base+=writes[index++].text.length;
    const first=writes[index].at+from-base;
    let pos=from;
    while(pos<to){
      const write=writes[index],end=Math.min(to,base+write.text.length);
      edits.push({from:write.at+pos-base,to:write.at+end-base,mark:end===to?mark:""});
      if(end<to){base=end;index++}
      pos=end;
    }
    const last=edits.at(-1).to;
    if(last-first>to-from)spanning.set(first,last);
  }
}

export function redactCommandOutput(chunks,{environment=process.env,partial=()=>false}={}){
  if(!chunks.length)return "";
  const secrets=secretValuesIn(environment),pipes=new Map(),edits=[],spanning=new Map();
  let text="";
  for(const {stream,text:piece} of chunks){
    const clean=piece.replaceAll("\0","");if(!clean)continue;
    if(!pipes.has(stream))pipes.set(stream,[]);
    pipes.get(stream).push({at:text.length,text:clean});text+=clean;
  }
  if(pipes.size>1)for(const [stream,writes] of pipes){
    const ranges=commandMasks(writes.map(write=>write.text).join(""),secrets,partial(stream));
    pipeMasks(writes,ranges,edits,spanning);
  }
  for(const range of commandMasks(text,secrets,partial(chunks.at(-1).stream))){
    // A field continuing on its own pipe can appear to end inside an unrelated line. Prefer that complete field,
    // but never ignore a configured value or a possible unfinished one in the joined text.
    if(!range.known&&spanning.get(range.from)>=range.to)continue;
    edits.push(range);
  }
  let shown="",copied=0;
  for(const {from,to,mark} of mergedMasks(edits)){shown+=text.slice(copied,from)+mark;copied=to}
  return shown+text.slice(copied);
}

// The person's home folders: the home of the account Trebell runs as and the environment's USERPROFILE and HOME, in no order of
// their own. Only an absolute folder that is not a root (a root would turn every path into ~), without its trailing separators,
// also with forward slashes when it has backslashes (Windows programs print both), the longest first so a home inside another goes
// whole.
function homeFoldersIn(environment){
  const folders=new Set();
  for(const value of [homedir(),environment?.USERPROFILE,environment?.HOME]){
    if(typeof value!=="string"||!win32.isAbsolute(value))continue;
    const folder=value.replace(/[\\/]+$/,"");
    if(!folder||/^[a-z]:$/i.test(folder))continue;
    folders.add(folder);
    if(folder.includes("\\"))folders.add(folder.replaceAll("\\","/"));
  }
  return [...folders].sort((first,second)=>second.length-first.length);
}

// A character that continues a folder's name: where one follows, the folder found is the start of another (/home/adam is not
// /home/ada) and stays.
const NAME_GOES_ON=/[\p{L}\p{N}_-]/u;
function writeHomesAsTilde(text,folders){
  for(const folder of folders){
    let shown="",copied=0;
    for(let at=text.indexOf(folder);at>=0;at=text.indexOf(folder,at+1)){
      const after=text[at+folder.length];
      if(at<copied||(after!==undefined&&NAME_GOES_ON.test(after)))continue;
      shown+=text.slice(copied,at)+"~";
      copied=at+folder.length;
    }
    text=shown+text.slice(copied);
  }
  return text;
}

// Follow sorted UTF-16 positions through one pass over the text. A cut inside a secret moves to the end of the mask:
// the whole mark belongs to the stretch where the secret began.
// A header's normalized spaces move separately, so a credential after a tool call still starts in the next stretch.
function moveCuts(text,cuts,step){
  let next=0,shift=0;
  function move(start,end,replacement){
    while(next<cuts.length&&cuts[next]<=start)cuts[next++]+=shift;
    shift+=replacement.length-(end-start);
    while(next<cuts.length&&cuts[next]<=end)cuts[next++]=end+shift;
  }
  const shown=step(text,(start,end,replacement,parts)=>{
    if(parts)for(const part of parts)move(...part);
    else move(start,end,replacement);
  });
  while(next<cuts.length)cuts[next++]+=shift;
  return shown;
}

function replaceEach(text,values,standIn,cuts=null){
  for(const value of values){
    if(!cuts)text=text.split(value).join(standIn);
    else if(text.includes(value))text=moveCuts(text,cuts,(shown,replaced)=>shown.replaceAll(value,(match,at)=>{
      replaced(at,at+match.length,standIn);return standIn;
    }));
  }
  return text;
}

// text (read as a string; null or undefined is empty) without its secrets. The steps, in order: NUL characters out (one inside a
// secret would keep it from matching, and some stores end text at one); with redactHomes, the person's home folders as ~; the
// environment's secret values; the shapes; with trim, white space at both ends last (a secret value may itself begin or end with
// white space). Options: environment, where the secret values and home folders come from (process.env unless given); forPeople,
// true for text only a person reads, never a model, which takes PEOPLE_SHAPES and its home folders instead of the model's;
// _environmentSecrets, the environment's secret values when the caller has listed them already (redactSecretValue).
export function redactSecretText(text,options={}){
  const cuts=options._replyCuts;
  const environment=options.environment===undefined?process.env:options.environment;
  const secrets=Array.isArray(options._environmentSecrets)?options._environmentSecrets:secretValuesIn(environment);
  const forPeople=options.forPeople===true;
  const writeHomes=forPeople?shown=>writeHomesAsTilde(shown,homeFoldersIn(environment))
    :shown=>replaceEach(shown,modelHomeFolders(environment),"~");
  const steps=[
    shown=>cuts?replaceEach(shown,["\0"],"",cuts):shown.replaceAll("\0",""),
    options.redactHomes?writeHomes:null,
    shown=>replaceEach(shown,secrets,MASK,cuts),
    ...(forPeople?PEOPLE_SHAPES:cuts?MODEL_SHAPES.map(step=>shown=>moveCuts(shown,cuts,step)):MODEL_SHAPES),
    options.trim?shown=>shown.trim():null,
  ];
  return steps.reduce((shown,step)=>step?step(shown):shown,String(text??""));
}

// A header may still be a plain word, or may take a value after the next chunk or tool. The model rules above
// normalize its case and spaces only when the value appears. Send the part both spellings already agree on.
function pendingHeaderAt(text){
  const header=/\b(?:bearer\s*|x-api-key:\s*|authorization:\s*(?:b(?:a(?:s(?:i(?:c\s*)?)?)?)?)?)$/i.exec(text);
  const suffix=header??/\b[a-z-]{1,13}$/i.exec(text);
  if(!suffix)return text.length;
  const word=suffix[0].toLowerCase();
  const target=["Bearer ","Authorization: Basic ","x-api-key: "].find(name=>header?word[0]===name[0].toLowerCase():name.toLowerCase().startsWith(word));
  if(!target)return text.length;
  let kept=0;
  while(kept<suffix[0].length&&suffix[0][kept]===target[kept])kept++;
  return suffix.index+kept;
}

// A live snapshot can keep the original spelling of an incomplete header. The append-only stream also waits
// for its spelling to settle. Neither publishes a partial secret. This changes no text passed to the model.
export function stableReplyPrefix(text,{environment=process.env,snapshot=false}={}){
  const end=pendingSecretAt(text,secretValuesIn(environment));
  return text.slice(0,snapshot?end:Math.min(end,pendingHeaderAt(text)));
}

// Redact the merged reply exactly as the thread store does, carrying the stretches' starts and ends through the same passes.
// The positions must be in order. Redacting each stretch alone misses a value whose header was in another stretch.
export function redactReplyText(text,positions,{environment=process.env}={}){
  const offsets=positions.slice();
  return {text:redactSecretText(text,{environment,_replyCuts:offsets}),offsets};
}

export function redactSecretValue(value,options={},depth=0){
  const {environment=process.env,maxDepth=10,maxArray=100,maxFields=200,forPeople=false,_environmentSecrets=null}=options;
  if(depth>maxDepth)return "[bounded]";
  if(typeof value==="string")return redactSecretText(value,{environment,forPeople,_environmentSecrets});
  if(value==null||typeof value==="number"||typeof value==="boolean")return value;
  const environmentSecrets=Array.isArray(_environmentSecrets)?_environmentSecrets:secretValuesIn(environment);
  const deeper={environment,maxDepth,maxArray,maxFields,forPeople,_environmentSecrets:environmentSecrets};
  if(Array.isArray(value))return value.slice(0,maxArray).map((item,index,array)=>{
    if(index>0&&isSecretCliFlag(array[index-1]))return "[redacted]";
    return redactSecretValue(item,deeper,depth+1);
  });
  if(typeof value!=="object")return redactSecretText(String(value),{environment,forPeople,_environmentSecrets:environmentSecrets});
  const out={};
  for(const [key,item] of Object.entries(value).slice(0,maxFields)){
    if(SENSITIVE_KEYS.has(normalizedKey(key))){out[key]="[redacted]";continue}
    out[key]=redactSecretValue(item,deeper,depth+1);
  }
  return out;
}
