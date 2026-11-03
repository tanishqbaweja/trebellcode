import { test,expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// Send now, then Stop while Claude Code's command runs (review of tour CL-A1-F-1), on the real relay with Claude Code's SDK scripted:
// the message waits in Claude Code's queue behind the command and never reaches the model, so its row says it was not sent, also
// after a reload, and its text is back in the composer to send again; it never reads as sent inside the stopped turn.
const auditDir=fileURLToPath(new URL("../../visual-audit/",import.meta.url));mkdirSync(auditDir,{recursive:true});
const NOT_SENT="Not sent: Claude Code had not taken this message in when the turn was stopped.";

test("a message sent now that Claude Code had not taken in when Stop came says it was not sent and comes back to the composer",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  const harness=await startClaudeRelay({turn:({message,emit,signal})=>{
    // A steered message waits behind the command: Claude Code takes nothing in until the command ends.
    if(message.priority==="now")return;
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"tool_use",id:"bash-1",name:"Bash",input:{command:"node slow.js",description:"Run slow.js"}}]}});
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  }});
  try{
    harness.seedThread("Slow run");
    await routeClaudeApp(page,harness,{permissionMode:"full"});
    await page.goto("/");
    await page.locator(".thread-row .thread-main[title=\"Slow run\"]").click();
    const composer=page.getByTestId("composer"),stop=page.getByRole("button",{name:"Stop",exact:true});
    await composer.click();await page.keyboard.type("Run node slow.js",{delay:5});await page.getByTestId("send").click();
    await expect(stop).toBeVisible({timeout:15_000});
    // A follow-up, queued while the command runs, then Send now.
    await composer.click();await page.keyboard.type("After that, say ONE-DONE.",{delay:5});await page.getByTestId("send").click();
    const queued=page.locator(".queued-message");
    await expect(queued).toHaveCount(1,{timeout:15_000});
    await queued.getByRole("button",{name:"Send now",exact:true}).click();
    await expect(queued).toHaveCount(0,{timeout:15_000});
    const bubble=page.locator(".user-row").filter({hasText:"After that, say ONE-DONE."});
    await expect(bubble).toHaveCount(1);
    await expect(bubble.locator(".user-not-sent")).toHaveCount(0);
    // Stop while the command runs: the message was never taken in.
    await stop.click();
    await expect(stop).toHaveCount(0,{timeout:15_000});
    await expect(bubble.locator(".user-not-sent")).toHaveText(NOT_SENT,{timeout:15_000});
    await expect(composer).toHaveValue("After that, say ONE-DONE.");
    for(const mode of ["dark","light"]){
      if(mode==="light"){await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","light")}
      await page.screenshot({animations:"disabled",path:`${auditDir}claude-send-now-stop-${mode}-1280x800.png`});
    }
    // A reload reads it as not sent too.
    await page.reload();
    await page.locator(".thread-row .thread-main[title=\"Slow run\"]").click();
    await expect(page.locator(".user-row").filter({hasText:"After that, say ONE-DONE."}).locator(".user-not-sent")).toHaveText(NOT_SENT,{timeout:15_000});
  }finally{await harness.close()}
});
