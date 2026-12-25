import assert from "node:assert/strict";
import test from "node:test";
import { emptyServer, readPutIn, splitCommand, type TypedServer } from "./put-in";

// What becomes of an address, a command or JSON that is put in for a server (CONNECT-SERVER-01).

const one = (put: string): TypedServer => {
  const { servers } = readPutIn(put);
  assert.equal(servers.length, 1, put);
  return servers[0]!;
};
const program = (more: Partial<TypedServer>): TypedServer => ({ ...emptyServer("program"), ...more });

test("CONNECT-SERVER-01: an address is a web service named by its host, and stays as it was typed", () => {
  assert.deepEqual(readPutIn(" https://mcp.example.com/mcp "), { kind: "web", servers: [{ ...emptyServer("web"), name: "example", url: "https://mcp.example.com/mcp" }] });
  const names = ["https://example.com/", "http://localhost:3000/mcp", "http://127.0.0.1:8080/", "https://docs.tools.example.org/sse", "https://mcp.example.com/mcp?api_key=abc"].map(url => one(url).name);
  assert.deepEqual(names, ["example", "localhost", "127.0.0.1", "example", "example"]);
  assert.equal(one("https://mcp.example.com/mcp?api_key=abc").url, "https://mcp.example.com/mcp?api_key=abc");
});

test("CONNECT-SERVER-01 b: a command is split by its quotes, and is named by what it runs", () => {
  assert.deepEqual(one('"C:\\Program Files\\tool\\tool.exe" --root "H:\\my notes"'), program({ name: "tool", command: "C:\\Program Files\\tool\\tool.exe", args: ["--root", "H:\\my notes"] }));
  assert.deepEqual(splitCommand(`a  'b c' d"e f"g ""`), ["a", "b c", "de fg", ""]);
  const named = ["npx -y @example/files-mcp --read-only", "npx -y @example/files-mcp@1.2.3", "uvx mcp-server-git", "docker run -i --rm mcp/github:latest", "node H:/tools/server.js", "python -m weather_mcp", "files-mcp"].map(put => one(put).name);
  assert.deepEqual(named, ["files-mcp", "files-mcp", "mcp-server-git", "github", "server", "weather_mcp", "files-mcp"]);
});

test("CONNECT-SERVER-01 a: JSON gives the program, its options and its variables, a secret one as a Secret, and one that names a variable as on this computer", () => {
  const json = JSON.stringify({ mcpServers: { files: { command: "npx", args: ["-y", "@example/files-mcp"], env: { FILES_TOKEN: "abc123", FILES_ROOT: "H:/notes", HOME_OF: "${HOME_OF}", OTHER: "$SOMETHING_ELSE" }, cwd: "~/notes" } } });
  assert.deepEqual(readPutIn(json), { kind: "json", servers: [program({ name: "files", command: "npx", args: ["-y", "@example/files-mcp"], folder: "~/notes", variables: [
    { name: "FILES_TOKEN", from: "secret", value: "abc123" }, { name: "FILES_ROOT", from: "value", value: "H:/notes" }, { name: "HOME_OF", from: "computer", value: "" }, { name: "OTHER", from: "secret", value: "" },
  ] })] });
});

test("CONNECT-SERVER-01 a: a secret in a header, an option or an address of JSON goes under Variables with its name in its place, and stands nowhere else", () => {
  const web = one(JSON.stringify({ servers: { docs: { type: "http", url: "https://mcp.example.com/mcp?api_key=k-123", headers: { Authorization: "Bearer abc123", "X-Team": "red", "X-Api-Key": "${DOCS_KEY}" } } } }));
  assert.deepEqual([web.url, web.headers], ["https://mcp.example.com/mcp?api_key=${API_KEY}", [{ name: "Authorization", value: "Bearer ${KEY}" }, { name: "X-Team", value: "red" }, { name: "X-Api-Key", value: "${DOCS_KEY}" }]]);
  assert.deepEqual(web.variables, [{ name: "API_KEY", from: "secret", value: "k-123" }, { name: "KEY", from: "secret", value: "abc123" }, { name: "DOCS_KEY", from: "computer", value: "" }]);
  const files = one(JSON.stringify({ command: ["files-mcp", "--token=abc", "--api-key", "def"], args: ["--header", "Authorization: Bearer ghi", "--root", "${FILES_ROOT}"], environment: { FILES_ROOT: "H:/notes" } }));
  assert.deepEqual([files.name, files.args], ["files-mcp", ["--token=${TOKEN}", "--api-key", "${API_KEY}", "--header", "Authorization: Bearer ${KEY}", "--root", "${FILES_ROOT}"]]);
  // Each option that names a variable is read, however many stand one after the other.
  const many = one(JSON.stringify({ command: "a-mcp", args: ["${ONE}", "${TWO}", "--x=${env:THREE}", "${FOUR:-none}"] }));
  assert.deepEqual([many.args, many.variables.map(({ name, from }) => `${name} ${from}`)], [["${ONE}", "${TWO}", "--x=${THREE}", "${FOUR}"], ["ONE computer", "TWO computer", "THREE computer", "FOUR computer"]]);
  assert.deepEqual(files.variables.map(({ name, from }) => [name, from]), [["FILES_ROOT", "value"], ["TOKEN", "secret"], ["API_KEY", "secret"], ["KEY", "secret"]]);
});

test("CONNECT-SERVER-01: JSON can hold several servers, one alone, or a piece of a file without its braces, under the names other programs use", () => {
  const names = (put: string): readonly string[] => readPutIn(put).servers.map(({ name, kind }) => `${name} ${kind}`);
  assert.deepEqual(names('{"mcp_servers":{"a":{"command":"a-mcp"},"b":{"serverUrl":"https://b.example.com/"},"c":{"note":"no server"}}}'), ["a program", "b web"]);
  assert.deepEqual(names('"files": { "command": "files-mcp" },'), ["files program"]);
  assert.deepEqual(names('{"mcp":{"docs":{"httpUrl":"https://docs.example.com/mcp"}}}'), ["docs web"]);
  assert.deepEqual(names('[{"name":"x","command":"x-mcp"}]'), ["x program"]);
});

test("CONNECT-SERVER-01: what is none of these is said to be nothing, and nothing of it is guessed", () => {
  for (const put of ["", "   ", "{ broken", "[1,2]", "{}", "https://", "ftp://files.example.com/x", "<html>", "first line\nsecond line"]) assert.deepEqual(readPutIn(put), { kind: "none", servers: [] }, put);
});
