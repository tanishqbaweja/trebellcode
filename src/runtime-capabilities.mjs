const BASE_RUNTIME_CAPABILITIES=Object.freeze({
  queue:true,
  fork:false,
  rewind:false,
  compaction:false,
  compactionStop:false,
  mcpInjection:false,
  systemPromptInjection:false,
  dynamicTools:false,
  dynamicToolExpansion:false,
  nativeLsp:false,
  languageIntelligence:false,
  nativeSandbox:false,
  permissionInterception:true,
  clientFilesystem:false,
  clientTerminal:false,
  usageReporting:false,
  contextReporting:false,
  detachedTasks:false,
  multiModelFanout:false,
  backgroundProcesses:false,
  delegation:false,
  harnessTools:false,
  collaborationModes:false,
  nativeQueue:false,
  nativeHistoryPagination:false,
  threadSearch:true,
  steering:false,
  runtimeProfileSwitching:false,
  projectOwnership:false,
  videoAttachments:true,
  managedInference:false,
});

const RUNTIME_CAPABILITY_OVERRIDES=Object.freeze({
  native:Object.freeze({
    fork:true,rewind:true,compaction:true,mcpInjection:true,systemPromptInjection:true,dynamicTools:true,dynamicToolExpansion:true,languageIntelligence:true,clientFilesystem:true,clientTerminal:true,usageReporting:true,contextReporting:true,detachedTasks:true,multiModelFanout:true,backgroundProcesses:true,nativeQueue:true,nativeHistoryPagination:true,steering:true,delegation:true,managedInference:true,
  }),
  codex:Object.freeze({
    fork:true,rewind:true,compaction:true,systemPromptInjection:true,dynamicTools:true,languageIntelligence:true,nativeSandbox:true,
    usageReporting:true,detachedTasks:true,multiModelFanout:true,delegation:true,harnessTools:true,collaborationModes:true,
    nativeQueue:true,nativeHistoryPagination:true,steering:true,runtimeProfileSwitching:true,projectOwnership:true,
  }),
  claude:Object.freeze({fork:true,rewind:true,compaction:true,mcpInjection:true,languageIntelligence:true,usageReporting:true,runtimeProfileSwitching:true,detachedTasks:true,multiModelFanout:true,delegation:true,steering:true,collaborationModes:true}),
  opencode:Object.freeze({fork:true,rewind:true,compaction:true,nativeLsp:true,languageIntelligence:true,usageReporting:true,detachedTasks:true,multiModelFanout:true,delegation:true,steering:true}),
  // Cursor's plan mode is the composer's Plan mode; Read only runs in its ask mode.
  // ACP harnesses run their own file and shell tools; only Antigravity reads files through Trebell, and none writes through it.
  // None of these four can go back in a conversation: the thread is cut, and its next message starts a fresh session that is handed what the
  // thread kept. Cursor has no compaction either, so a thread compacts the same way ("fresh"), and only when the person asks: Cursor looks
  // after its context by itself.
  cursor:Object.freeze({fork:"runtime",rewind:true,compaction:"fresh",mcpInjection:true,detachedTasks:true,multiModelFanout:true,delegation:true,collaborationModes:true}),
  // Grok takes a message into its running turn with a call of its own (_x.ai/interject), compacts with its /compact command and counts the
  // tokens of each answer. Google's Antigravity program (agy acp) does all three as well, says how full its context is and takes videos;
  // the server before it does none, which its session says as it is asked (AcpAgentSession.steers, compactCommand).
  grok:Object.freeze({fork:"runtime",rewind:true,compaction:true,steering:true,usageReporting:true,mcpInjection:true,detachedTasks:true,multiModelFanout:true,delegation:true}),
  antigravity:Object.freeze({fork:"runtime",rewind:true,compaction:true,steering:true,usageReporting:true,contextReporting:true,mcpInjection:true,clientFilesystem:true,detachedTasks:true,multiModelFanout:true,delegation:true}),
  // Muse Code takes a message into its running turn (turn/steer), Trebell's MCP servers into its sessions, and reports its tokens,
  // context and the work it runs past a turn. It compacts with session/compact, between turns, which a Stop ends. A fork is a thread
  // whose next message starts a fresh Muse Code session with the earlier messages handed over.
  muse:Object.freeze({fork:true,rewind:true,compaction:true,compactionStop:true,steering:true,mcpInjection:true,usageReporting:true,contextReporting:true,detachedTasks:true}),
});

export function sharedRuntimeCapabilities(kind){
  const runtime=String(kind||"").trim().toLowerCase();
  return {...BASE_RUNTIME_CAPABILITIES,...(RUNTIME_CAPABILITY_OVERRIDES[runtime]||{})};
}

export const runtimeCapabilityKinds=Object.freeze(Object.keys(RUNTIME_CAPABILITY_OVERRIDES));
