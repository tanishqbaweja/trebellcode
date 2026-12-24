import type { ServerRequestResolvedParams, ToolCallParams } from "../protocol/wire";
import type { AgentSocket, RpcServerRequest } from "../socket/agent-socket";
import { fields } from "./answers";

// Only the actions in the tool catalog belong here. The preload also exposes window and profile controls to the person.
type Actions<Name extends string> = Record<Name, (...args: unknown[]) => Promise<unknown>>;
type Browser = Actions<"navigate" | "back" | "forward" | "reload" | "snapshot" | "runtime" | "click" | "type" | "setViewport" | "screenshot">;
type Computer = Actions<"move" | "click" | "scroll" | "type" | "key" | "screenshot">;
interface Bridge {
  readonly platform?: string;
  readonly browser?: Browser;
  readonly computer?: Computer;
}

function devices() {
  const bridge = (globalThis as { trebellDesktop?: Bridge }).trebellDesktop;
  return { browser: bridge?.browser, computer: bridge?.platform === "win32" ? bridge.computer : undefined };
}

/** A submit offers just the groups the window can run. Access to input is checked separately on every call. */
export function desktopTools() {
  const { browser, computer } = devices();
  return { browser: Boolean(browser), computer: Boolean(computer) };
}

const json = (value: unknown) => ({ type: "inputText", text: JSON.stringify(value) });
const failure = (text: string) => ({ success: false, contentItems: [{ type: "inputText", text }] });

async function browserCall(browser: Browser, tool: string, args: ReturnType<typeof fields>) {
  switch (tool) {
    case "open": return [json(await browser.navigate(args.url))];
    case "back": case "forward": case "reload": case "snapshot": case "runtime": return [json(await browser[tool]())];
    case "click": return [json(await browser.click(args.ref))];
    case "type": return [json(await browser.type(args.ref, args.text))];
    case "set_viewport": return [json(await browser.setViewport(args.width, args.height))];
    case "screenshot": {
      const { dataUrl, url, title, width, height } = fields(await browser.screenshot());
      return [{ type: "inputImage", imageUrl: dataUrl }, json({ url, title, width, height })];
    }
    default: throw new Error(`Unknown Trebell browser tool: ${tool}`);
  }
}

async function computerCall(computer: Computer, tool: string, args: ReturnType<typeof fields>) {
  switch (tool) {
    case "move": return [json(await computer.move(args.x, args.y))];
    case "click": return [json(await computer.click(args))];
    case "scroll": return [json(await computer.scroll(args.delta))];
    case "type": return [json(await computer.type(args.text))];
    case "key": return [json(await computer.key(args.key))];
    case "screenshot": {
      const { dataUrl, width, height, displayId, originX, originY, scaleFactor } = fields(await computer.screenshot());
      return [{ type: "inputImage", imageUrl: dataUrl }, json({ width, height, displayId, originX, originY, scaleFactor })];
    }
    default: throw new Error(`Unknown Trebell computer tool: ${tool}`);
  }
}

// Wait on the same import so actions reach the bridge in request order even when several arrive before the catalog has loaded.
let catalog: Promise<typeof import("../../../src/shared-tool-catalog.mjs")> | undefined;

/** The relay records browser evidence from this answer. The window never sends a separate receipt. */
async function run(call: ToolCallParams, toolAccess: boolean, current: () => boolean) {
  const { namespace, tool } = call;
  const { browser, computer } = devices();
  const args = fields(call.arguments);
  try {
    let invoke;
    if (namespace === "trebell_browser") {
      if (!browser) return failure("Agent browser is only available in the desktop app.");
      invoke = () => browserCall(browser, tool, args);
    } else if (namespace === "trebell_computer") {
      if (!computer) return failure("Computer use is only available in the Windows desktop app.");
      if (tool !== "screenshot" && (!toolAccess || call.trebellAccess?.permissionMode !== "full")) return failure("Desktop mouse and keyboard control requires Full access mode.");
      invoke = () => computerCall(computer, tool, args);
    } else return failure(`No client-defined dynamic tool is registered for ${namespace || "default"}/${tool}`);
    catalog ??= import("../../../src/shared-tool-catalog.mjs").catch((error: unknown) => {
      catalog = undefined;
      console.error("The window's tools could not be loaded", error);
      throw new Error("Part of Trebell could not load. Reload Trebell to get it back.");
    });
    const { sharedToolResponseContent } = await catalog;
    // The socket may have closed while the catalog loaded. Do not start an action for a call the relay already ended.
    if (!current()) return null;
    return { success: true, contentItems: sharedToolResponseContent(namespace, await invoke()) };
  } catch (error) {
    return failure(error instanceof Error && error.message ? error.message : String(error));
  }
}

/** A tool is never handed over like a card. Keep only its identity across reconnects, not the arguments, result or a retry. */
export function windowTools(socket: AgentSocket) {
  const seen = new Set<string>();
  const pending = new Map<RpcServerRequest["id"], ToolCallParams>();
  return {
    receive(request: RpcServerRequest, toolAccess: boolean): boolean {
      if (request.method !== "item/tool/call" || !socket.ready) return false;
      const call = request.params as ToolCallParams | undefined;
      if (typeof call?.threadId !== "string" || !call.threadId.trim() || typeof call.tool !== "string" || !call.tool) return false;
      const key = JSON.stringify([request.id, call.threadId, call.turnId, call.callId]);
      if (seen.has(key) || pending.has(request.id)) return true;
      seen.add(key);
      pending.set(request.id, call);
      const current = () => socket.ready && pending.get(request.id) === call;
      void run(call, toolAccess, current).then(result => {
        if (!current()) return;
        pending.delete(request.id);
        if (result) socket.answer(request, result);
      });
      return true;
    },
    resolved(params: unknown): void {
      const resolved = params as ServerRequestResolvedParams | undefined;
      if (resolved && (resolved.threadId == null || pending.get(resolved.requestId)?.threadId === resolved.threadId)) pending.delete(resolved.requestId);
    },
    dropped: () => pending.clear(),
  };
}
