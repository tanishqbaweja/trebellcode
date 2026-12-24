const KINDS=new Set(["read","edit","execute","fetch","network","other"]);

export function normalizePolicyKind(value){
  const kind=String(value||"").trim().toLowerCase();
  if(["edit","write","file_write","file-write","workspace_write","workspace-write","patch"].includes(kind))return "edit";
  if(["read","readonly","read_only","read-only","glob","grep","search","list"].includes(kind))return "read";
  if(["execute","exec","bash","shell","terminal","command","process"].includes(kind))return "execute";
  if(["fetch","web","webfetch","web_fetch","browse"].includes(kind))return "fetch";
  if(["network","http","https","socket"].includes(kind))return "network";
  return KINDS.has(kind)?kind:"other";
}
