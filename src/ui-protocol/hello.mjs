import { z } from "zod";
import { rpcErrorBody } from "./rpc.mjs";
import { RELAY_THREAD_OWNERS, canViewRelayThreads, harnessSendList } from "../relay-thread-view.mjs";

// The hello (WIRE-HELLO-01, WIRE-HELLO-02): once per socket, after initialize is answered and before initialized, the window names the
// protocol version it speaks and the features it takes, and the server switches on, for that socket alone, those it has.

export const PROTOCOL_VERSION=1;
// The features of version 1, each switching on the shapes and methods its WIRE item names.
export const helloFeature=z.enum(["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"]);
export const HELLO_FEATURES=Object.freeze(helloFeature.options);

// A window of a later version may name features this version does not know; the server switches on only those it has, so accepts takes
// any name. answers names the server's requests the window answers, by method (approvals, questions, forms, the agent's calls of the
// app's tools): the server gives the window only requests of those methods, so a hello that names none, or leaves answers out, gets
// none. A window that never says hello (a classic window) is given every request, as before the hello.
// harnessSends names the harnesses the window can send to. A list the server cannot read grants nothing and breaks nothing else.
const harnessSends=z.array(z.string()).min(1).refine(list=>harnessSendList(list).length>0);
export const helloParams=z.object({protocol:z.int().positive(),accepts:z.array(z.string().min(1)),answers:z.array(z.string().min(1)).optional(),harnessSends:harnessSends.optional().catch(undefined)});
export const helloResult=z.object({
  protocol:z.int().positive(),
  features:z.array(helloFeature),
  server:z.object({version:z.string().min(1)}),
  serverNowMs:z.number(),
  relayThreads:z.array(z.enum(RELAY_THREAD_OWNERS)).min(1).optional(),
  harnessSends:harnessSends.optional(),
}).refine(({protocol,features,relayThreads})=>!relayThreads||(canViewRelayThreads(protocol,features)&&new Set(relayThreads).size===relayThreads.length),{path:["relayThreads"]})
  .refine(({protocol,features,relayThreads,harnessSends})=>!harnessSends||(protocol===1&&features.includes("submit")&&harnessSends.every(owner=>owner==="native"||relayThreads?.includes(owner))),{path:["harnessSends"]});
// A server older than the hello answers -32601; one that speaks none of the window's versions answers -32602 with the versions it
// speaks, which the window's version notice names.
export const helloError=z.union([
  rpcErrorBody.extend({code:z.literal(-32601)}),
  rpcErrorBody.extend({code:z.literal(-32602),data:z.object({protocols:z.array(z.int().positive()).min(1)})}),
]);
