// How Trebell starts the Azure CLI on Windows, where it has no az.exe: the Python of the install a known launcher belongs to (the
// MSI's wbin\az.cmd, the ZIP's bin\az.cmd, pip's Scripts\az.bat, and a Scoop shim forwarding to one), with the launcher's
// AZ_INSTALLER and -X utf8; an az.exe as it is; any other launcher through cmd.exe, a line break in an argument handed to az in a file.
// The layouts are files of the test's own; the cmd.exe route runs a launcher of the test's own that starts Node.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { azureCliLaunch, launcherAzureInstaller, withLineBreaksInFiles } from "../src/azure-cli-launch.mjs";
import { createNativeSourceControlExecutor, sourceControlLaunch } from "../src/native-source-control.mjs";

// The MSI's launcher, as the Azure CLI's Windows build writes it: AZ_INSTALLER, then the install's Python on azure.cli.
const MSI_LAUNCHER = [
  "::",
  ":: Microsoft Azure CLI - Windows Installer - Author file components script",
  ":: Copyright (C) Microsoft Corporation. All Rights Reserved.",
  "::",
  "",
  "@IF EXIST \"%~dp0\\..\\python.exe\" (",
  "  SET AZ_INSTALLER=MSI",
  "  \"%~dp0\\..\\python.exe\" -IBm azure.cli %*",
  ") ELSE (",
  "  echo Failed to load python executable.",
  "  exit /b 1",
  ")",
  "",
].join("\r\n");
const PATHEXT = ".COM;.EXE;.BAT;.CMD";

// A machine of files only: the paths in files are there (folders too), with their text.
function machine(files) {
  const lower = new Map(Object.entries(files).map(([path, text]) => [path.toLowerCase(), text]));
  return {
    platform: "win32",
    exists: path => lower.has(String(path).toLowerCase()),
    read: path => { const text = lower.get(String(path).toLowerCase()); if (text == null) throw new Error("ENOENT " + path); return text; },
  };
}
const install = (root, launcherFolder, launcherText, extra = {}) => ({
  [`${root}\\${launcherFolder}\\az.cmd`]: launcherText,
  [`${root}\\python.exe`]: "MZ",
  [`${root}\\Lib\\site-packages\\azure\\cli`]: "",
  ...extra,
});

test("the MSI's and the ZIP's az.cmd start the install's own Python on azure.cli in UTF-8, with the AZ_INSTALLER the launcher sets", () => {
  const msi = "C:\\Program Files\\Microsoft SDKs\\Azure\\CLI2";
  assert.deepEqual(azureCliLaunch({ env: { PATH: `C:\\Windows;${msi}\\wbin`, PATHEXT }, ...machine(install(msi, "wbin", MSI_LAUNCHER)) }),
    { command: `${msi}\\python.exe`, args: ["-X", "utf8", "-IBm", "azure.cli"], env: { AZ_INSTALLER: "MSI" }, throughShell: false });
  const zip = "D:\\tools\\azure-cli";
  assert.deepEqual(azureCliLaunch({ env: { PATH: `${zip}\\bin`, PATHEXT }, ...machine(install(zip, "bin", MSI_LAUNCHER.replace("=MSI", "=ZIP"))) }),
    { command: `${zip}\\python.exe`, args: ["-X", "utf8", "-IBm", "azure.cli"], env: { AZ_INSTALLER: "ZIP" }, throughShell: false });
  // pip's launcher in a virtual environment, whose python.exe is in Scripts beside it; a launcher that sets no AZ_INSTALLER sets none.
  const venv = "C:\\work\\.venv";
  const pip = { [`${venv}\\Scripts\\az.bat`]: "@echo off\r\n\"%~dp0python.exe\" -m azure.cli %*\r\n", [`${venv}\\Scripts\\python.exe`]: "MZ", [`${venv}\\Lib\\site-packages\\azure\\cli`]: "" };
  assert.deepEqual(azureCliLaunch({ env: { PATH: `${venv}\\Scripts`, PATHEXT }, ...machine(pip) }),
    { command: `${venv}\\Scripts\\python.exe`, args: ["-X", "utf8", "-IBm", "azure.cli"], env: {}, throughShell: false });
  // A Scoop shim forwards to the ZIP's launcher.
  const scoop = "C:\\Users\\ana\\scoop", app = `${scoop}\\apps\\azure-cli\\current`;
  const shimmed = { [`${scoop}\\shims\\az.cmd`]: `@rem ${app}\\bin\\az.cmd\r\n@"${app}\\bin\\az.cmd" %*\r\n`, ...install(app, "bin", MSI_LAUNCHER.replace("=MSI", "=ZIP")) };
  assert.equal(azureCliLaunch({ env: { PATH: `${scoop}\\shims`, PATHEXT }, ...machine(shimmed) }).command, `${app}\\python.exe`);
});

test("an az.exe runs as it is, an az found nowhere and any az off Windows run as az, and other launchers go through cmd.exe", () => {
  const plain = { command: "az", args: [], env: {}, throughShell: false };
  // A file found on PATH is named with the extension as PATHEXT spells it, which Windows takes in any case.
  assert.deepEqual(azureCliLaunch({ env: { PATH: "C:\\pipx\\bin", PATHEXT }, ...machine({ "C:\\pipx\\bin\\az.exe": "MZ" }) }), { ...plain, command: "C:\\pipx\\bin\\az.EXE" });
  assert.deepEqual(azureCliLaunch({ env: { PATH: "C:\\empty", PATHEXT }, ...machine({}) }), plain);
  assert.deepEqual(azureCliLaunch({ env: { PATH: "/usr/bin" }, ...machine({ "/usr/bin/az": "" }), platform: "linux" }), plain);
  // A launcher whose install is not the Azure CLI's (no azure\cli beside its Python), and one in a folder of no known install.
  const other = "C:\\tools";
  assert.deepEqual(azureCliLaunch({ env: { PATH: `${other}\\bin`, PATHEXT }, ...machine({ [`${other}\\bin\\az.cmd`]: MSI_LAUNCHER, [`${other}\\python.exe`]: "MZ" }) }),
    { ...plain, command: `${other}\\bin\\az.CMD`, throughShell: true });
  const msi = "C:\\Azure\\CLI2";
  assert.deepEqual(azureCliLaunch({ env: { PATH: `${msi}\\launchers`, PATHEXT }, ...machine({ ...install(msi, "wbin", MSI_LAUNCHER), [`${msi}\\launchers\\az.cmd`]: MSI_LAUNCHER }) }),
    { ...plain, command: `${msi}\\launchers\\az.CMD`, throughShell: true });
});

test("the AZ_INSTALLER a launcher sets is read as cmd.exe reads its SET line", () => {
  assert.equal(launcherAzureInstaller(MSI_LAUNCHER), "MSI");
  assert.equal(launcherAzureInstaller("@set \"AZ_INSTALLER=ZIP\"\r\n"), "ZIP");
  assert.equal(launcherAzureInstaller("SET az_installer=MSI"), "MSI");
  assert.equal(launcherAzureInstaller("REM SET AZ_INSTALLER=MSI\r\n"), null);
  assert.equal(launcherAzureInstaller("SET AZ_INSTALLER=%INSTALLER%"), null);
  assert.equal(launcherAzureInstaller(""), null);
});

test("an argument with a line break reaches az in a file of its own, which is gone once az has answered", async () => {
  let seen = null;
  const answer = await withLineBreaksInFiles(["repos", "pr", "create", "--description", "Line one\r\nLine two\n", "--title", "One line"], async given => {
    seen = await Promise.all(given.map(async arg => arg.startsWith("@") ? { file: arg.slice(1), text: await readFile(arg.slice(1), "utf8") } : arg));
    return "answered";
  });
  assert.equal(answer, "answered");
  assert.deepEqual(seen.filter(arg => typeof arg === "string"), ["repos", "pr", "create", "--description", "--title", "One line"]);
  assert.equal(seen[4].text, "Line one\r\nLine two\n");
  await assert.rejects(readFile(seen[4].file, "utf8"), { code: "ENOENT" });
  const untouched = ["repos", "pr", "list"];
  assert.equal(await withLineBreaksInFiles(untouched, given => given), untouched, "nothing to hand over: the same arguments");
});

test("Native's source-control executor starts az as azureCliLaunch says, with az's own variables", () => {
  const msi = "C:\\Azure\\CLI2", env = { PATH: `${msi}\\wbin`, PATHEXT, AZURE_DEVOPS_EXT_PAT: "azure-token", GH_TOKEN: "github" };
  const launch = sourceControlLaunch("az", ["repos", "pr", "list"], { environment: env, platform: "win32", ...machine(install(msi, "wbin", MSI_LAUNCHER)) });
  assert.deepEqual([launch.command, launch.args, launch.throughShell], [`${msi}\\python.exe`, ["-X", "utf8", "-IBm", "azure.cli", "repos", "pr", "list"], false]);
  assert.equal(launch.env.AZ_INSTALLER, "MSI");assert.equal(launch.env.AZURE_DEVOPS_EXT_PAT, "azure-token");assert.equal(launch.env.GH_TOKEN, undefined);
  // Git, and az off Windows, start as they are.
  assert.deepEqual(sourceControlLaunch("git", ["status"], { environment: env, platform: "win32", ...machine({}) }).command, "git");
  assert.deepEqual(sourceControlLaunch("az", ["version"], { environment: env, platform: "linux", ...machine({}) }).args, ["version"]);
});

// The cmd.exe route end to end: an az.cmd of the test's own that no known install holds starts Node, which says what it got,
// reading each @ argument's file as az would. Before Trebell knew how az starts on Windows, no az.cmd ran at all.
test("an az.cmd Trebell does not know runs through cmd.exe, a description's line breaks handed over in a file", { skip: process.platform !== "win32" && "Windows launchers" }, async t => {
  const root = await mkdtemp(join(tmpdir(), "trebell-az-launcher-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }));
  const bin = join(root, "tools"), script = join(root, "az-stand-in.mjs");
  await mkdir(bin, { recursive: true });
  await writeFile(script, String.raw`
import { readFileSync } from "node:fs";
const args = process.argv.slice(2).map(arg => arg.startsWith("@") ? { file: readFileSync(arg.slice(1), "utf8") } : arg);
process.stdout.write(JSON.stringify(args));
`, "utf8");
  await writeFile(join(bin, "az.cmd"), `@echo off\r\n"${process.execPath}" "${script}" %*\r\n`, "utf8");
  const environment = { PATH: `${bin};${process.env.SystemRoot}\\System32`, PATHEXT, SystemRoot: process.env.SystemRoot, COMSPEC: process.env.COMSPEC, TEMP: root, TMP: root };
  const executor = createNativeSourceControlExecutor({ environment, platform: "win32" });
  const body = "Adds the cart.\r\n\r\nSee \"Checkout\" & the 100% test plan.";
  const result = await executor.run("az", ["repos", "pr", "create", "--title", "Add the cart", "--description", body], { cwd: root, timeout: 30_000 });
  assert.equal(result.ok, true, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), ["repos", "pr", "create", "--title", "Add the cart", "--description", { file: body }]);
  const piped = await executor.runStdin("az", ["--title", "Line one\nLine two"], "", { cwd: root, timeout: 30_000 });
  assert.equal(piped.ok, true, piped.stderr);
  assert.deepEqual(JSON.parse(piped.stdout), ["--title", { file: "Line one\nLine two" }]);
});
