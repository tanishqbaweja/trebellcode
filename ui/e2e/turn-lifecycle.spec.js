import { test,expect } from "@playwright/test";
import { openCode2App,send,shots,stopButton } from "./opencode-relay-app.js";

// A turn's life as a person sees it on a harness that does not do as asked: a usage limit that the follow-ups queued behind the turn
// would each run into. The real relay, OpenCode 2 session and @opencode/client run against a fake OpenCode 2 server
// (tests/fixtures/fake-opencode2-server.mjs).
const QUOTA="You have reached your OpenCode Go usage limit for this 5-hour window.";
// A reply as the conversation shows it, streaming or done.
const said=(page,text)=>page.getByText(text,{exact:true});
const reply=(emit,sessionID,id,words,{done=true}={})=>{
  emit({type:"session.text.started",data:{sessionID,assistantMessageID:id,ordinal:0}});
  emit({type:"session.text.delta",data:{sessionID,assistantMessageID:id,delta:words}});
  if(done)emit({type:"session.execution.succeeded",data:{sessionID}});
};

// Each follow-up queued behind a turn that a usage limit ended ran into the same limit as it started. The queue holds, saying why, until
// the thread runs a turn again: the person sends once the limit has reset, and the queue goes on after that turn.
test("follow-ups queued behind a turn a usage limit ended stay queued and held until the thread runs a turn again",async({page})=>{
  test.setTimeout(90_000);
  let turns=0,limit=()=>{};
  await openCode2App(page,({sessionID,emit})=>{
    turns++;emit({type:"session.execution.started",data:{sessionID}});
    if(turns===1){limit=()=>emit({type:"session.execution.failed",data:{sessionID,error:{type:"provider.quota",status:429,message:QUOTA}}});return}
    reply(emit,sessionID,"msg_a"+turns,`Answer ${turns}.`);
  },async()=>{
    await send(page,"Refactor the parser");
    await expect(stopButton(page)).toBeVisible({timeout:20_000});
    await send(page,"Then update the docs");
    const queued=page.locator(".queued-message"),label=queued.locator(":scope > span");
    await expect(label).toHaveText(["Queued"]);
    limit();
    await expect(page.locator(".tool-event.kind-error").filter({hasText:QUOTA})).toBeVisible({timeout:20_000});
    await expect(label).toHaveText(["Queued · held after a usage limit"]);
    await expect(label).toHaveAttribute("title","A usage limit holds the queue: it goes on once this thread runs a turn again. Send now sends this follow-up now.");
    await page.waitForTimeout(1500);
    expect(turns,"the follow-up did not run into the limit").toBe(1);
    await shots(page,"turn-lifecycle-queue-held-after-usage-limit",()=>expect(label).toHaveText(["Queued · held after a usage limit"]));
    await send(page,"The limit has reset, carry on");
    await expect(said(page,"Answer 2.")).toBeVisible({timeout:20_000});
    await expect(said(page,"Answer 3."),"the queue goes on after that turn").toBeVisible({timeout:20_000});
    await expect(queued).toHaveCount(0);
  });
});
