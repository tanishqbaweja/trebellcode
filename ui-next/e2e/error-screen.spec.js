import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { t } from "../src/strings/strings.ts";

// The error screen (LAYOUT-ERROR-01), reached through the gallery's crash entry, a part that fails while drawing: the app's error
// boundary shows the screen on the whole window, with the error's message, Back to classic, Copy error, Reload and the report.

const CRASH="/next/gallery/crash";
const crashMessage=t("gallery.crashError");

test("LAYOUT-ERROR-01 a: a part that fails while drawing shows the error screen with the error's message, the three buttons and the report, the keyboard on Back to classic",async({page})=>{
  const consoleErrors=[],fonts=[];
  page.on("console",message=>{if(message.type()==="error")consoleErrors.push(message.text())});
  page.on("request",request=>{if(request.resourceType()==="font")fonts.push(new URL(request.url()).pathname)});
  await page.goto(CRASH);
  const screen=hook(page,"error.screen");
  await expect(screen).toBeVisible();
  await expect(screen).toContainText(crashMessage);
  for(const name of ["error.backToClassic","error.copy","error.reload","error.report"])await expect(hook(page,name)).toBeVisible();
  await expect(hook(page,"error.copy")).toHaveAttribute("data-tb-state","idle");
  await expect(hook(page,"error.report")).toContainText(crashMessage);
  // Nothing of the shell is left half drawn behind it.
  await expect(hook(page,"layout.shell")).toHaveCount(0);
  // The keyboard starts on Back to classic, and Tab goes on to Copy error, Reload and the report.
  await expect(hook(page,"error.backToClassic")).toBeFocused();
  for(const name of ["error.copy","error.reload","error.report"]){await page.keyboard.press("Tab");await expect(hook(page,name)).toBeFocused()}
  // The error also goes to the console.
  expect(consoleErrors.some(text=>text.includes(crashMessage)),consoleErrors.join("\n")).toBe(true);
  // The screen is still: no animation runs on it (PRIN-MOTION-01 a).
  await page.mouse.move(0,0);
  await page.waitForTimeout(1_500);
  expect(await page.evaluate(()=>document.getAnimations().filter(animation=>animation.playState==="running"&&animation.effect?.getTiming().iterations===Infinity).length)).toBe(0);
  // It needs no font file: the break came before anything else drew, and the screen draws in the system's faces.
  expect(fonts).toEqual([]);
});

test("LAYOUT-ERROR-01 b: Copy error copies the report with the error and the server's version, never what the person typed, and reads Copied for 1.5 s",async({page,context,baseURL,request})=>{
  await context.grantPermissions(["clipboard-read","clipboard-write"],{origin:baseURL});
  const {version}=await (await request.get("/api/bootstrap")).json();
  // A draft kept in the new UI's storage before the break: the report never holds one.
  await page.goto("/api/health");
  await page.evaluate(()=>localStorage.setItem("trebell-next:drafts",JSON.stringify({"thread:th-41":{text:"secret-draft-41"}})));
  await page.goto("/next/gallery");
  await expect(hook(page,"gallery")).toBeVisible();
  // The app asked for the server's version as it started; the break comes after the answer.
  await page.waitForLoadState("networkidle");
  await page.locator('[data-tb="gallery.entry"][data-tb-entry="crash"]').click();
  await expect(hook(page,"error.screen")).toBeVisible();
  const copy=hook(page,"error.copy");
  await copy.click();
  await expect(copy).toHaveAttribute("data-tb-state","copied");
  await expect(copy).toHaveText(t("error.copied"));
  // Windows' clipboard hands the text back with each line ending in CR LF, where the report's end in LF.
  const copied=(await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,"\n");
  expect(copied).toBe(await hook(page,"error.report").textContent());
  expect(copied).toContain(crashMessage);
  expect(copied).toContain(t("error.report.server",{version}));
  expect(copied).toMatch(/^Build: \d+\.\d+\.\d+\+\S+$/m);
  expect(copied).toContain(t("error.report.address",{address:new URL("/next/gallery/crash",baseURL).href}));
  expect(copied).not.toContain("secret-draft-41");
  // It reads Copied for 1.5 s, then Copy error again.
  await page.waitForTimeout(1_000);
  await expect(copy).toHaveAttribute("data-tb-state","copied");
  await expect(copy).toHaveAttribute("data-tb-state","idle",{timeout:2_000});
  await expect(copy).toHaveText(t("error.copy"));
});

test("LAYOUT-ERROR-01 c: a clipboard that refuses makes the button read Copy failed, and the report stays to select",async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:()=>Promise.reject(new DOMException("Write permission denied.","NotAllowedError"))}});
  });
  await page.goto(CRASH);
  const copy=hook(page,"error.copy");
  await copy.click();
  await expect(copy).toHaveAttribute("data-tb-state","refused");
  await expect(copy).toHaveText(t("error.copyFailed"));
  const report=hook(page,"error.report");
  await expect(report).toBeVisible();
  await expect(report).toContainText(crashMessage);
  expect(await report.evaluate(element=>getComputedStyle(element).userSelect)).not.toBe("none");
});

test("LAYOUT-ERROR-01 d: in a browser tab Back to classic goes to /, and Reload loads the new UI again",async({page})=>{
  await page.goto(CRASH);
  await hook(page,"error.backToClassic").click();
  await expect.poll(()=>new URL(page.url()).pathname).toBe("/");
  await page.goto(CRASH);
  await expect(hook(page,"error.screen")).toBeVisible();
  await page.evaluate(()=>{window.__beforeReload=true});
  await hook(page,"error.reload").click();
  await expect.poll(()=>page.evaluate(()=>window.__beforeReload===undefined)).toBe(true);
  expect(new URL(page.url()).pathname).toBe(CRASH);
  // The new UI loaded again; at this address the same part fails again, so its error screen shows again.
  await expect(hook(page,"error.screen")).toBeVisible();
});
