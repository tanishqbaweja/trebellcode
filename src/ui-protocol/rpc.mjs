import { z } from "zod";

// The JSON-RPC messages of the agent and Codex sockets as the new UI speaks them (docs/ui-spec/15-wire.md WIRE-SOCKET-01): a request
// {id, method, params}, its answer {id, result} or {id, error}, and a notification {method, params}. The window numbers its own
// requests; the server's requests to the window (approvals, questions, forms, the agent's app tool calls) have string ids.
// An object schema here checks the fields it names and lets every other field through, as the stored shapes carry more than any reader
// reads. These schemas are the wire contract of the new UI (ui-next), which imports their types, and of the server's tests, which check
// frames against them; they import nothing but zod, so the new UI's build never takes Node's types or the server's code with them.

export const rpcId=z.union([z.string().min(1),z.int()]);
export const rpcErrorBody=z.object({code:z.int(),message:z.string(),data:z.unknown().optional()});
// A message with a method is a request when it has an id and a notification when it has none; an answer has an id and no method.
export const rpcRequest=z.object({id:rpcId,method:z.string().min(1),params:z.unknown().optional()});
export const rpcNotification=z.object({method:z.string().min(1),params:z.unknown().optional(),id:z.never().optional()});
export const rpcAnswer=z.union([
  z.object({id:rpcId,result:z.json(),method:z.never().optional(),error:z.never().optional()}),
  z.object({id:rpcId,error:rpcErrorBody,method:z.never().optional(),result:z.never().optional()}),
]);

// The error of a read that names a thread, an item or a submission the server does not have: -32602 with the reason in data.
export const notFoundError=reason=>z.object({code:z.literal(-32602),message:z.string().min(1),data:z.object({reason:z.literal(reason)})});

// The window's first request on a socket: the classic's params (ui/src/rpc.js) under the window's own client name.
export const initializeParams=z.object({
  clientInfo:z.object({name:z.string().min(1),title:z.string().optional(),version:z.string()}),
  capabilities:z.object({
    experimentalApi:z.boolean().optional(),
    mcpServerOpenaiFormElicitation:z.boolean().optional(),
    extensions:z.record(z.string(),z.unknown()).optional(),
  }).optional(),
});
export const initializeResult=z.object({userAgent:z.string().min(1),capabilities:z.object({experimentalApi:z.boolean().optional()}).optional()});
// initialized is a notification with empty params, sent after the hello's answer.
export const initializedParams=z.object({});
