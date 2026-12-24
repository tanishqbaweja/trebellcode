// The statuses a tool call ends with: a later update of one goes nowhere, and a call in any other can still change.
export const SETTLED_ITEM_STATUSES=new Set(["completed","failed","declined","stopped","cancelled","canceled","rejected","skipped","notRun"]);
