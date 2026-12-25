import { holdsSecret, isSecretCliArgument, isSecretCliFlag, isSecretEnvironmentName } from "../../../../src/secret-names.mjs";

// What was put in for a server (CONNECT-SERVER-01): its web address, the command that starts it, or the JSON a server's own page gives. It is taken
// apart here, in the window, so nothing of it is run, looked up or sent. A secret in JSON goes under Variables at once, with its name in its place.

export type VariableFrom = "value" | "computer" | "secret";
/** A variable as it stands in the form. value: "" for one of this computer, and for a secret nobody typed yet. */
export interface TypedVariable {
  readonly name: string;
  readonly from: VariableFrom;
  readonly value: string;
}
export interface TypedHeader {
  readonly name: string;
  readonly value: string;
}
/** A server as it stands in the form. A program and a web service each leave the other's fields empty. */
export interface TypedServer {
  readonly kind: "program" | "web";
  readonly name: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly folder: string;
  readonly url: string;
  readonly headers: readonly TypedHeader[];
  readonly variables: readonly TypedVariable[];
}
export interface PutIn {
  readonly kind: "web" | "program" | "json" | "none";
  readonly servers: readonly TypedServer[];
}
const NOTHING: PutIn = { kind: "none", servers: [] };
const EMPTY = { name: "", command: "", args: [], folder: "", url: "", headers: [], variables: [] } as const;
export const emptyServer = (kind: TypedServer["kind"]): TypedServer => ({ kind, ...EMPTY });

type Json = Readonly<Record<string, unknown>>;
const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : "");
const first = (json: Json, names: readonly string[]): unknown => names.map(name => json[name]).find(value => value !== undefined && value !== null);

/** A command split as a shell splits it, by its double and single quotes. A backslash stands for itself, as in a path of Windows. */
export function splitCommand(line: string): readonly string[] {
  const parts: string[] = [];
  let part: string | null = null, quote = "";
  for (const letter of line) {
    if (quote !== "") {
      if (letter === quote) quote = "";
      else part += letter;
    } else if (letter === '"' || letter === "'") {
      quote = letter;
      part ??= "";
    } else if (/\s/.test(letter)) {
      if (part !== null) parts.push(part);
      part = null;
    } else part = (part ?? "") + letter;
  }
  return part === null ? parts : [...parts, part];
}

const RUNNERS = /^(?:npx|bunx|pnpx|uvx|pipx|node|bun|deno|python3?|py|docker|podman|cmd|sh|bash|npm|pnpm|yarn|uv|go|cargo|java|dotnet)$/i;
/** What a runner is told to do before it names what it runs. */
const VERBS = new Set(["run", "exec", "x", "dlx", "tool", "/c", "-c", "-m", "-y", "-jar"]);
const lastOf = (path: string): string => path.replace(/[\\/]+$/, "").split(/[\\/]/).at(-1) ?? "";
const plain = (name: string): string => name.replace(/\.(?:exe|cmd|bat|ps1|m?js|cjs|ts|py|sh|jar|dll)$/i, "");
/** A name for a program: the package a runner runs, or the program itself. */
function nameOfProgram(command: string, args: readonly string[]): string {
  const own = plain(lastOf(command));
  if (!RUNNERS.test(own)) return own;
  const what = args.find(arg => !arg.startsWith("-") && !VERBS.has(arg.toLowerCase()) && !arg.includes("="));
  // A package can name its version, and an image its tag.
  return what === undefined ? own : plain(lastOf(what).replace(/(?<=.)[@:][^@:]*$/, "")) || own;
}
/** A name for a web service: its host without the parts every such host has. */
function nameOfAddress(url: string): string {
  let host: string;
  try {
    host = new URL(url.replace(/\$\{[^}]*\}/g, "x")).hostname;
  } catch {
    return "";
  }
  if (/^[\d.]+$/.test(host) || host.includes(":")) return host;
  const labels = host.split(".").filter(label => !["www", "mcp", "api"].includes(label));
  return (labels.length > 1 ? labels.at(-2) : labels[0]) ?? host;
}

const upper = (name: string): string => name.replace(/^-+/, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^(?=\d)/, "_").toUpperCase() || "KEY";
const NAMES_ONE = /^\$(?:\{(?:env:)?([A-Za-z_]\w*)(?::-[^}]*)?\}|([A-Za-z_]\w*))$/;

/** Takes the secrets of one server out of its texts as they are found, each under a name of its own. */
function secretsOf(): { readonly variables: TypedVariable[]; readonly keep: (name: string, value: string) => string } {
  const variables: TypedVariable[] = [];
  return {
    variables,
    keep(wanted, value) {
      const named = NAMES_ONE.exec(value), name = named?.[1] ?? named?.[2] ?? null;
      const held = variables.find(variable => (name === null ? variable.from === "secret" && variable.value === value : variable.name === name));
      if (held) return `\${${held.name}}`;
      let own = name ?? wanted;
      for (let count = 2; variables.some(variable => variable.name === own); count++) own = `${wanted}_${String(count)}`;
      variables.push(name === null ? { name: own, from: "secret", value } : { name: own, from: "computer", value: "" });
      return `\${${own}}`;
    },
  };
}
const PLACE = /\$\{(?:env:)?([A-Za-z_]\w*)(?::-[^}]*)?\}/g;

function argsIn(list: readonly string[], keep: ReturnType<typeof secretsOf>["keep"], known: ReadonlySet<string>): readonly string[] {
  // A variable an option names is one of this computer, unless the server has it already.
  const placed = (arg: string): string => arg.replace(PLACE, (_whole, name: string) => (known.has(name) ? `\${${name}}` : keep(name, `\${${name}}`)));
  return list.map((arg, at) => {
    if (arg.search(PLACE) >= 0) return placed(arg);
    const before = list[at - 1] ?? "", equals = arg.indexOf("=");
    if (isSecretCliFlag(before)) return keep(upper(before), arg);
    if (isSecretCliArgument(arg) && equals > 0) return `${arg.slice(0, equals + 1)}${keep(upper(arg.slice(0, equals)), arg.slice(equals + 1))}`;
    if (!holdsSecret(arg)) return arg;
    const header = /^([A-Za-z][\w-]*)(:\s*)((?:Bearer|Basic|Token)\s+)?(\S.*)$/i.exec(arg);
    if (header) return `${header[1]!}${header[2]!}${header[3] ?? ""}${keep(header[1]!.toLowerCase() === "authorization" ? "KEY" : upper(header[1]!), header[4]!)}`;
    return equals > 0 ? `${arg.slice(0, equals + 1)}${keep(upper(arg.slice(0, equals)), arg.slice(equals + 1))}` : keep("KEY", arg);
  });
}
function addressIn(url: string, keep: ReturnType<typeof secretsOf>["keep"]): string {
  const [front = "", query] = url.split("?", 2);
  const address = front.replace(/^(https?:\/\/)([^\s/@]+)@/i, (_whole, scheme: string, who: string) => `${scheme}${keep("KEY", who)}@`);
  if (query === undefined) return address;
  return `${address}?${query.split("&").map(part => {
    const equals = part.indexOf("="), name = part.slice(0, equals);
    return equals > 0 && part.length > equals + 1 && (/(?:token|key|secret|password|credential|authorization|cookie)/i.test(name) || holdsSecret(part)) ? `${name}=${keep(upper(name), part.slice(equals + 1))}` : part;
  }).join("&")}`;
}
function headersIn(json: unknown, keep: ReturnType<typeof secretsOf>["keep"]): readonly TypedHeader[] {
  const pairs = Array.isArray(json) ? json.filter(isRecord).map(item => [text(item["name"] ?? item["key"]), text(item["value"])] as const) : isRecord(json) ? Object.entries(json).map(([name, value]) => [name, text(value)] as const) : [];
  return pairs.filter(([name]) => name !== "").map(([name, value]) => {
    const [, scheme = "", rest = ""] = /^((?:Bearer|Basic|Token)\s+)?([\s\S]*)$/i.exec(value) ?? [], secret = name.toLowerCase() === "authorization" || isSecretEnvironmentName(name.replace(/-/g, "_"));
    if (rest === "" || !(secret || holdsSecret(value) || NAMES_ONE.test(rest))) return { name, value };
    return { name, value: `${scheme}${keep(name.toLowerCase() === "authorization" ? "KEY" : upper(name), rest)}` };
  });
}

function serverIn(name: string, json: Json): TypedServer | null {
  const { variables, keep } = secretsOf(), url = text(first(json, ["url", "serverUrl", "httpUrl"])), given = json["command"], [command = "", ...inCommand] = Array.isArray(given) ? given.map(text) : [text(given)];
  const env = first(json, ["env", "environment"]);
  for (const [variable, value] of Array.isArray(env) ? env.filter(isRecord).map(item => [text(item["name"]), item["value"]] as const) : isRecord(env) ? Object.entries(env) : []) {
    if (variable === "") continue;
    const said = text(value), names = NAMES_ONE.exec(said), of = names?.[1] ?? names?.[2] ?? null;
    // One that stands for a variable of another name cannot be read under its own, so it is asked for.
    if (of !== null) variables.push({ name: variable, from: of === variable ? "computer" : "secret", value: "" });
    else if (isSecretEnvironmentName(variable) || holdsSecret(said)) variables.push({ name: variable, from: "secret", value: said });
    else variables.push({ name: variable, from: "value", value: said });
  }
  if (url !== "") {
    const address = addressIn(url, keep), headers = headersIn(first(json, ["headers", "http_headers", "requestInit"]), keep);
    return { ...emptyServer("web"), name: name || nameOfAddress(url), url: address, headers, variables };
  }
  if (command === "") return null;
  const known = new Set(variables.map(variable => variable.name)), args = argsIn([...inCommand, ...(Array.isArray(json["args"]) ? json["args"].map(text) : [])], keep, known);
  return { ...emptyServer("program"), name: name || nameOfProgram(command, args), command, args, folder: text(json["cwd"]), variables };
}
const LISTS = ["mcpServers", "servers", "mcp_servers", "mcp"];
function serversIn(json: unknown): readonly TypedServer[] {
  if (Array.isArray(json)) return json.filter(isRecord).flatMap(item => serverIn(text(item["name"]), item) ?? []);
  if (!isRecord(json)) return [];
  const list = LISTS.map(name => json[name]).find(value => isRecord(value) || Array.isArray(value));
  if (list !== undefined) return serversIn(list);
  const one = serverIn(text(json["name"]), json);
  return one ? [one] : Object.entries(json).flatMap(([name, item]) => (isRecord(item) ? (serverIn(name, item) ?? []) : []));
}

/** Takes what was put in apart. JSON can lack the braces around it, as a page shows a piece of a file. */
export function readPutIn(put: string): PutIn {
  const line = put.trim();
  if (line === "") return NOTHING;
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(line)) return !/^https?:\/\/\S+$/i.test(line) || nameOfAddress(line) === "" ? NOTHING : { kind: "web", servers: [{ ...emptyServer("web"), name: nameOfAddress(line), url: line }] };
  if (/^[[{"]/.test(line) && /[\]}],?$/.test(line)) {
    for (const whole of [line, `{${line.replace(/,$/, "")}}`]) {
      try {
        const servers = serversIn(JSON.parse(whole));
        if (servers.length > 0) return { kind: "json", servers };
      } catch {
        // The other form is tried, then a command.
      }
    }
    if (!line.startsWith('"')) return NOTHING;
  }
  const [command, ...args] = splitCommand(line);
  // One word that is no path and no program's name, or several lines, is not a command.
  if (command === undefined || command === "" || /[\r\n]/.test(line) || /^[<{[(]/.test(command)) return NOTHING;
  return { kind: "program", servers: [{ ...emptyServer("program"), name: nameOfProgram(command, args), command, args }] };
}
