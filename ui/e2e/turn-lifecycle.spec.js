import { test,expect } from "@playwright/test";
import { openCode2App,send,shots,stopButton } from "./opencode-relay-app.js";

// A turn's life as a person sees it on a harness that does not do as asked: a Stop OpenCode never carries out, and a usage limit that
// the follow-ups queued behind the turn would each run into. The real relay, OpenCode 2 session and @opencode/client run against a
// fake OpenCode 2 server (tests/fixtures/fake-opencode2-server.mjs).
const QUOTA="You have reached your OpenCode Go usage limit for this 5-hour window.";
// A reply as the conversation shows it, streaming or done.
const said=(page,text)=>page.getByText(text,{exact:true});
const reply=(emit,sessionID,id,words,{done=true}={})=>{
  emit({type:"session.text.started",data:{sessionID,assistantMessageID:id,ordinal:0}});
  emit({type:"session.text.delta",data:{sessionID,assistantMessageID:id,delta:words}});
  if(done)emit({type:"session.execution.succeeded",data:{sessionID}});
};

// OpenCode 2 waits on the answer to its interrupt, with no time limit: one that never comes left the window on Stopping for good. The
// row says the Stop went unanswered, and the Stop becomes Force stop, which ends the turn stopped, with what it wrote, and closes the
// session; the next message starts OpenCode again.
test("a Stop OpenCode never carries out offers Force stop, which ends the turn stopped and leaves the next message to run",async({page})=>{
  test.setTimeout(90_000);
  let turns=0;
  await openCode2App(page,({sessionID,emit})=>{
    turns++;emit({type:"session.execution.started",data:{sessionID}});
    reply(emit,sessionID,"msg_a"+turns,turns===1?"Reading the parser first.":"Refactored it this time.",{done:turns>1});
  },async()=>{
    await send(page,"Refactor the parser");
    await expect(said(page,"Reading the parser first.")).toBeVisible({timeout:20_000});
    await stopButton(page).click();
    const stopping=page.getByRole("button",{name:"Stopping",exact:true}),force=page.getByRole("button",{name:"Force stop",exact:true});
    await expect(stopping).toBeVisible();await expect(stopping).toBeDisabled();
    await expect(force).toBeVisible({timeout:15_000});await expect(force).toBeEnabled();
    await expect(force).toHaveAttribute("title","End the turn and close its session");
    const notice=page.locator(".tool-event.kind-retry");await expect(notice).toHaveCount(1);
    await expect(notice.locator("summary strong")).toHaveText("OpenCode has not stopped this turn 2 seconds after Stop. Force stop ends the turn and closes OpenCode's session; your next message starts it again.");
    await expect(notice.locator("summary em")).toHaveText("waiting");
    await shots(page,"turn-lifecycle-force-stop-offered",()=>expect(force).toBeVisible());
    await force.click();
    await expect(force).toHaveCount(0,{timeout:10_000});await expect(stopping).toHaveCount(0);await expect(stopButton(page)).toHaveCount(0);
    await expect(page.getByTestId("turn-outcome").last()).toHaveText(/^stopped/);
    await expect(notice.locator("summary strong")).toHaveText("Stopped while waiting");
    await expect(said(page,"Reading the parser first."),"the turn keeps what it wrote").toBeVisible();
    await shots(page,"turn-lifecycle-force-stopped",()=>expect(stopButton(page)).toHaveCount(0));
    await send(page,"Refactor the parser again");
    await expect(said(page,"Refactored it this time.")).toBeVisible({timeout:20_000});
    expect(turns).toBe(2);
  },{routes:{"POST /api/session/ses_main/interrupt":()=>{}}},{stopConfirmMs:1500});
});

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

// The row of a Stop OpenCode leaves unanswered is a wait that only the turn's end settles: the reply going on meanwhile is no answer to
// the Stop, and the row read "Answered after a wait" while Force stop was still offered.
test("the row of a Stop OpenCode leaves unanswered keeps waiting while the turn's reply goes on, until the turn ends",async({page})=>{
  test.setTimeout(90_000);
  let more=()=>{};
  await openCode2App(page,({sessionID,emit})=>{
    emit({type:"session.execution.started",data:{sessionID}});
    reply(emit,sessionID,"msg_a1","Reading the parser first.",{done:false});
    more=()=>emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",delta:" Then the lexer."}});
  },async()=>{
    await send(page,"Refactor the parser");
    await expect(said(page,"Reading the parser first.")).toBeVisible({timeout:20_000});
    await stopButton(page).click();
    const force=page.getByRole("button",{name:"Force stop",exact:true}),notice=page.locator(".tool-event.kind-retry");
    const words="OpenCode has not stopped this turn 2 seconds after Stop. Force stop ends the turn and closes OpenCode's session; your next message starts it again.";
    await expect(force).toBeVisible({timeout:15_000});
    await expect(notice.locator("summary strong")).toHaveText(words);
    more();
    await expect(said(page,"Reading the parser first. Then the lexer.")).toBeVisible({timeout:10_000});
    await expect(notice.locator("summary strong"),"the reply going on is no answer to the Stop").toHaveText(words);
    await expect(notice.locator("summary em")).toHaveText("waiting");
    await expect(force).toBeEnabled();
    await force.click();
    await expect(notice.locator("summary strong")).toHaveText("Stopped while waiting",{timeout:10_000});
  },{routes:{"POST /api/session/ses_main/interrupt":()=>{}}},{stopConfirmMs:1500});
});

// The answer to a Stop can reach the window after its turn has ended (the harness ended the turn just as the wait for it was over). Force
// stop then stayed on, and the thread's next turn read Force stop from its start, whose press closes the session without asking the
// harness to stop first.
test("a Stop answered unanswered after its turn ended leaves no Force stop for the thread's next turn",async({page})=>{
  test.setTimeout(90_000);
  let turns=0,end=()=>{};
  // The relay's answer to the Stop waits here until the window has the turn's end.
  const held={id:null,answer:null};
  await page.routeWebSocket(/\/api\/agent\/ws/,ws=>{
    const server=ws.connectToServer();
    ws.onMessage(message=>{let parsed=null;try{parsed=JSON.parse(String(message))}catch{}if(parsed?.method==="turn/interrupt")held.id=parsed.id;server.send(message)});
    server.onMessage(message=>{
      let parsed=null;try{parsed=JSON.parse(String(message))}catch{}
      if(held.id!=null&&parsed?.id===held.id&&!parsed.method){held.answer=()=>ws.send(message);return}
      ws.send(message);
      if(parsed?.method==="turn/completed"&&held.answer){held.answer();held.answer=null}
    });
  });
  await openCode2App(page,({sessionID,emit})=>{
    turns++;emit({type:"session.execution.started",data:{sessionID}});
    reply(emit,sessionID,"msg_a"+turns,turns===1?"Reading the parser first.":"Refactoring it now.",{done:false});
    if(turns===1)end=()=>emit({type:"session.execution.interrupted",data:{sessionID,reason:"interrupt"}});
  },async()=>{
    await send(page,"Refactor the parser");
    await expect(said(page,"Reading the parser first.")).toBeVisible({timeout:20_000});
    await stopButton(page).click();
    await expect.poll(()=>held.answer!==null,{timeout:15_000}).toBe(true);
    end();
    await expect(page.getByTestId("turn-outcome").last()).toHaveText(/^stopped/,{timeout:10_000});
    await expect.poll(()=>held.answer,{timeout:10_000}).toBe(null);
    await send(page,"Refactor the parser again");
    await expect(said(page,"Refactoring it now.")).toBeVisible({timeout:20_000});
    await expect(stopButton(page),"the next turn's Stop asks the harness to stop").toBeVisible();
    await expect(page.getByRole("button",{name:"Force stop",exact:true})).toHaveCount(0);
  },{routes:{"POST /api/session/ses_main/interrupt":()=>{}}},{stopConfirmMs:1500});
});
