import { PROTOCOL_VERSION, helloParams } from "./ui-protocol/hello.mjs";
import { RELAY_THREAD_OWNERS, canViewRelayThreads, harnessSendList } from "./relay-thread-view.mjs";
import { settledTurnItems } from "./timeline-items.mjs";

// What a window gets from the server by what it says in its hello (docs/ui-spec/15-wire.md WIRE-HELLO-01, WIRE-HELLO-02): the hello's
// answer, the flag the server keeps with the window's socket, and what that flag decides: the frames the window gets, the shape of its
// read answers and the server's requests it is given. A window that never says hello (every classic window) is classic: it gets its
// frames and read answers exactly as before the hello, and every request.

// The versions of the new UI's protocol this server speaks.
export const SERVER_PROTOCOLS=Object.freeze([PROTOCOL_VERSION]);
// The features each socket has. The agent socket reads threads in the timeline shape, a running turn's resume with its items so far
// (timeline, WIRE-SHAPE-01, WIRE-RESUME-01), gives each text, reasoning and output delta its item's id and the offset it starts at
// (streamIdentity, WIRE-STREAM-01, WIRE-STREAM-02), gives Trebell Native's text as textSegment items with their superseded marks and
// its reasoning as reasoning items (segments, WIRE-SEGMENT-01 to WIRE-SEGMENT-03, WIRE-STREAM-02), its turn's phases, its waits among
// them, with its usage after each model call (phases, WIRE-PHASE-01, WIRE-PHASE-02, WIRE-USAGE-01), takes the person's send as one
// request, with its steps, its cancel and its read (submit, WIRE-SUBMIT-01 to WIRE-SUBMIT-05), lists every stored thread of every harness
// and sends each change of one, with the new UI's seen marks (threadFeed, WIRE-FEED-01 to WIRE-FEED-04), and gives one item as it stands
// (itemRead, WIRE-READ-01). Its calls of the window's tools carry the calling thread's access level (toolAccess, WIRE-REQUEST-01). It tells
// of each harness of this computer as what is known of it changes (harnesses, WIRE-HARNESS-01), of each slow action the server runs (jobs,
// WIRE-JOB-01), of the person's MCP servers as their list or what is known of one changes (connections, WIRE-CONNECT-01), and that what Usage shows
// is another now (usage, WIRE-USAGE-02).
// The Codex socket has none in M1 (WIRE-HELLO-02), and never the thread feed, which is the agent socket's alone.
export const AGENT_SOCKET_FEATURES=Object.freeze(["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
export const CODEX_SOCKET_FEATURES=Object.freeze([]);
// The feature each notification of the new UI's protocol needs (WIRE-HELLO-01's table): a window gets one only once its hello switched
// that feature on. A method no feature names (a progress note, which version 1 does not send) reaches no window.
const TREBELL_FRAME_FEATURES=Object.freeze({
  "trebell/turn/phase":"phases","trebell/thread/cost":"phases","trebell/turn/plan":"segments","trebell/turn/retry":"segments","trebell/turn/changes":"segments",
  "trebell/submission/phase":"submit","trebell/submission/failed":"submit",
  "trebell/threads/changed":"threadFeed","trebell/harness/changed":"harnesses","trebell/job/changed":"jobs","trebell/connection/changed":"connections","trebell/usage/changed":"usage",
});

const SPOKEN=`This server speaks version ${SERVER_PROTOCOLS.join(" and ")} of the new UI's protocol.`;
const UNREADABLE="A hello names the highest protocol version the window speaks (protocol) and the features it accepts (accepts).";

/**
 * Answers a window's trebell/hello on one socket. window holds what the server keeps with that socket: the answer is the socket's first
 * hello's answer, {result} or {error}, whatever a later hello says, so a second hello changes nothing. The hello sets window.hello, the
 * window's flag: the protocol, the features switched on (those the window accepts and the socket has) and the server's request methods
 * the window answers. A hello the server cannot serve is answered -32602 with the versions the server speaks, which the window's version
 * notice names, and switches on no feature; the window is still given only the requests it names, as no window that says hello is a
 * classic one.
 * features: the socket's own; version: the server's; now: its clock, in milliseconds.
 */
export function answerHello(window,params,{features,version,now=Date.now,segmentedHarnesses=null,harnessSends=[]}){
  if(window.helloAnswer)return window.helloAnswer;
  const asked=helloParams.safeParse(params);
  const protocol=asked.success?Math.max(0,...SERVER_PROTOCOLS.filter(spoken=>spoken<=asked.data.protocol)):0;
  const answers=new Set(Array.isArray(params?.answers)?params.answers.filter(method=>typeof method==="string"&&method):[]);
  if(!protocol){
    window.hello=Object.freeze({protocol:null,features:new Set(),answers});
    window.helloAnswer={error:{code:-32602,message:asked.success?SPOKEN:UNREADABLE,data:{protocols:[...SERVER_PROTOCOLS]}}};
    return window.helloAnswer;
  }
  const accepted=new Set(asked.data.accepts),on=features.filter(feature=>accepted.has(feature));
  // Advertise only streams the relay actually segments. A second hello cannot widen the saved answer.
  const owners=segmentedHarnesses&&canViewRelayThreads(protocol,on)?RELAY_THREAD_OWNERS.filter(owner=>segmentedHarnesses.has(owner)):[];
  const view=owners.length?{relayThreads:Object.freeze(owners)}:{};
  // Reading even a fully segmented thread gives no right to send to it: the window asks for each harness it can drive.
  const sends=harnessSendList(harnessSends).filter(owner=>asked.data.harnessSends?.includes(owner)&&(owner==="native"||owners.includes(owner)));
  if(protocol===1&&on.includes("submit")&&sends.length)view.harnessSends=Object.freeze(sends);
  window.hello=Object.freeze({protocol,features:new Set(on),answers,...view});
  window.helloAnswer={result:{protocol,features:on,server:{version:String(version)},serverNowMs:now(),...view}};
  return window.helloAnswer;
}

/** Whether a window takes the server's requests of method (WIRE-REQUEST-01): one that said hello those its hello names, a classic one every one. */
export function takesRequest(hello,method){
  return hello?hello.answers.has(String(method)):true;
}

const isTrebellMethod=method=>typeof method==="string"&&method.startsWith("trebell/");
/**
 * What one window gets of a frame the server sends every window ({method, params}). A classic window gets it as it is, and never one of
 * the new UI's own (a trebell/ method, WIRE-COEXIST-05). A window that said hello gets what shape gives for its flag: another frame,
 * null for none, or undefined for the frame as it is. A trebell/ frame goes only to the windows whose hello switched its feature on
 * (TREBELL_FRAME_FEATURES), whatever shape says, so a window that takes the timeline alone never gets one (WIRE-HELLO-01 c).
 */
export function windowFrame(hello,frame,shape=null){
  const own=isTrebellMethod(frame?.method);
  if(!hello)return own?null:frame;
  if(own&&!hello.features.has(TREBELL_FRAME_FEATURES[frame.method]))return null;
  const shaped=typeof shape==="function"?shape(hello):undefined;
  return shaped===undefined?frame:shaped;
}

// A turn as a timeline read gives it (WIRE-SHAPE-01): its status is one of inProgress, completed, failed and cancelled (a stopped turn).
// A turn a Trebell restart cut off is stored interrupted (AgentThreadStore.reconcileRestart), which Trebell's readers of stored turns
// read as stopped (the classic's turn outcome, the thread's handoff), so a timeline read gives it cancelled, with its error.
const TIMELINE_TURN_STATUSES=Object.freeze({interrupted:"cancelled"});
/** A stored turn's status as a timeline read gives it (a turn a restart cut off reads cancelled), for an answer that names it alone. */
export const timelineTurnStatus=status=>Object.hasOwn(TIMELINE_TURN_STATUSES,String(status))?TIMELINE_TURN_STATUSES[status]:status;
// An ended turn's step of work that nothing follows any more settles with its turn (settledTurnItems).
function timelineTurn(turn){
  const status=timelineTurnStatus(turn?.status),items=status==="inProgress"?turn?.items:settledTurnItems(turn?.items);
  return status===turn?.status&&items===turn?.items?turn:{...turn,status,...(items===turn.items?{}:{items})};
}
// The same list when no turn changed, so an answer that needs no change is passed on as it is.
function timelineTurns(turns){
  if(!Array.isArray(turns))return turns;
  const shaped=turns.map(timelineTurn);return shaped.some((turn,index)=>turn!==turns[index])?shaped:turns;
}
function timelineThread(thread){
  const turns=timelineTurns(thread?.turns);return turns===thread?.turns?thread:{...thread,turns};
}

/**
 * A read's answer in the timeline shape (WIRE-SHAPE-01), for a window whose hello switched the timeline on: thread/read and thread/resume
 * give their thread, and thread/turns/list its page, with each turn's status one of the timeline's; thread/items/list's items are as
 * stored. A rename (thread/name/set) answers with the stored thread, turns and all (WIRE-FEED-02), which the wire contract reads as a
 * timeline thread, so it is given in the same shape. The answer itself when nothing in it changes; the stored thread it was read from is
 * never changed.
 */
export function timelineRead(method,result){
  if(!result||typeof result!=="object")return result;
  if(method==="thread/read"||method==="thread/resume"||method==="trebell/thread/view"||method==="thread/name/set"){const thread=timelineThread(result.thread);return thread===result.thread?result:{...result,thread}}
  if(method==="thread/turns/list"){const data=timelineTurns(result.data);return data===result.data?result:{...result,data}}
  return result;
}
