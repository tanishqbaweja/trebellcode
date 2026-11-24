import { test,expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// An MCP server Claude Code uses can ask the person something in the middle of a call. Its question reaches the card for MCP requests,
// on the real relay with Claude Code's SDK scripted: one that only asks to go on offers Allow session, which then answers it for the
// rest of the session, and a form's fields are filled in and sent back to the server.
const auditDir=fileURLToPath(new URL("../../visual-audit/",import.meta.url));mkdirSync(auditDir,{recursive:true});
const CONSENT={serverName:"desktop-control",message:"Allow clicking Save in the Export dialog?",mode:"form",requestedSchema:{type:"object",properties:{}}};
const FORM={serverName:"deploy",message:"Which environment should the preview go to?",mode:"form",requestedSchema:{type:"object",required:["target"],properties:{target:{type:"string",title:"Environment",enum:["staging","production"]}}}};

async function openThread(page,title){
  const row=page.locator(".thread-row").filter({has:page.locator(`.thread-main[title="${title}"]`)});
  await expect(row).toBeVisible({timeout:15_000});await row.locator(".thread-main").click();await expect(row).toHaveClass(/active/);
  await expect(page.getByTestId("composer")).not.toHaveAttribute("placeholder","Opening thread…");
}
async function send(page,text){await page.getByTestId("composer").click();await page.keyboard.type(text,{delay:5});await page.getByTestId("send").click()}

test("a Claude Code thread's MCP server questions reach the card, Allow session holds for the session, and a form's answer reaches the server",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  const answers=[];
  const harness=await startClaudeRelay({turn:async({message,index,options,emit,signal})=>{
    const answer=await options.onElicitation(index<2?CONSENT:FORM,{signal,requestId:"elicitation-"+index});
    answers.push(answer);
    const said=answer.action!=="accept"?"The server was not allowed to go on.":index<2?"Clicked Save in the Export dialog.":`Deployed the preview to ${answer.content?.target}.`;
    for(const frame of claudeReply(message,said))emit(frame);
  }});
  try{
    harness.seedThread("Export report");
    await routeClaudeApp(page,harness,{permissionMode:"full"});
    await page.goto("/");await openThread(page,"Export report");
    const card=page.getByTestId("mcp-elicitation"),dialog=card.getByRole("dialog");

    await send(page,"Save the export");
    await expect(dialog).toBeVisible({timeout:15_000});
    await expect(dialog.locator("#mcp-elicitation-title")).toHaveText("App needs input");
    await expect(dialog.locator(".mcp-elicitation-message").first()).toHaveText(CONSENT.message);
    await expect(dialog.locator(".modal-actions > span")).toHaveText("desktop-control");
    await expect(dialog.locator(".modal-actions button")).toHaveText(["Decline","Allow session","Allow"]);
    // The card covers the page, its appearance toggle too: this one is seen dark, the form's below light.
    await page.screenshot({animations:"disabled",path:`${auditDir}claude-mcp-question-allow-session-dark-1280x800.png`});
    await dialog.getByRole("button",{name:"Allow session",exact:true}).click();
    await expect(card).toHaveCount(0);
    await expect(page.getByText("Clicked Save in the Export dialog.",{exact:true})).toHaveCount(1,{timeout:15_000});

    // The same question again: allowed for the session, it is not asked.
    await send(page,"Save it once more");
    await expect(page.getByText("Clicked Save in the Export dialog.",{exact:true})).toHaveCount(2,{timeout:15_000});
    await expect(card).toHaveCount(0);

    // A form: its field is filled in on the card and goes back to the server.
    await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","light");
    await send(page,"Deploy a preview");
    await expect(dialog).toBeVisible({timeout:15_000});
    await expect(dialog.locator(".modal-actions > span")).toHaveText("deploy");
    await dialog.locator("select").selectOption("staging");
    await page.screenshot({animations:"disabled",path:`${auditDir}claude-mcp-question-form-light-1280x800.png`});
    await dialog.getByRole("button",{name:"Submit",exact:true}).click();
    await expect(page.getByText("Deployed the preview to staging.",{exact:true})).toBeVisible({timeout:15_000});
    await expect(card).toHaveCount(0);
    expect(answers).toEqual([{action:"accept",content:{}},{action:"accept",content:{}},{action:"accept",content:{target:"staging"}}]);
  }finally{await harness.close()}
});
