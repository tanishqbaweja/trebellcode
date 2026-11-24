import { test,expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// Each line a Claude Code Monitor reports wakes Claude for a turn of its own. The desktop's "finished" alert, sent at the end of every
// turn of the open thread, came once a line: on the real relay with Claude Code's SDK scripted, the turns that only answer a line send
// none, and the person's turn and the one that reports the Monitor's end each send theirs.
const MONITOR={task_id:"monitor-1",task_type:"local_bash",description:"Watch the build log"};

async function openThread(page,title){
  const row=page.locator(".thread-row").filter({has:page.locator(`.thread-main[title="${title}"]`)});
  await expect(row).toBeVisible({timeout:15_000});await row.locator(".thread-main").click();await expect(row).toHaveClass(/active/);
  await expect(page.getByTestId("composer")).not.toHaveAttribute("placeholder","Opening thread…");
}
async function send(page,text){await page.getByTestId("composer").click();await page.keyboard.type(text,{delay:5});await page.getByTestId("send").click()}

test("a Claude Code Monitor's progress lines send no finished alert, and the turn that reports its end does",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  await page.addInitScript(()=>{window.trebellDesktop={notify:note=>{(window.__trebellNotes||=[]).push(note)}}});
  let claudeSays=null;
  const harness=await startClaudeRelay({turn:async({message,emit})=>{
    claudeSays=emit;
    emit({type:"system",subtype:"background_tasks_changed",tasks:[MONITOR],uuid:randomUUID(),session_id:"s"});
    for(const frame of claudeReply(message,"Watching the build log."))emit(frame);
  }});
  // Claude saying something on its own, as a Monitor's line or a task's end wakes it.
  const wake=text=>{
    claudeSays({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text}]}});
    claudeSays({type:"result",subtype:"success",is_error:false,result:text,total_cost_usd:0,usage:{input_tokens:3,output_tokens:1}});
  };
  try{
    harness.seedThread("Build watch");
    await routeClaudeApp(page,harness,{permissionMode:"full"});
    await page.goto("/");await openThread(page,"Build watch");
    const alerts=()=>page.evaluate(()=>(window.__trebellNotes||[]).map(note=>note.title));
    const stop=page.getByRole("button",{name:"Stop",exact:true});
    await send(page,"Watch the build log");
    await expect(page.getByText("Watching the build log.",{exact:true})).toBeVisible({timeout:15_000});
    await expect(stop).toHaveCount(0,{timeout:15_000});
    await expect.poll(alerts).toEqual(["Trebell Code finished"]);
    for(const line of ["The build is at 50%.","The build is at 90%."]){
      wake(line);
      await expect(page.getByText(line,{exact:true})).toBeVisible({timeout:15_000});
      await expect(stop).toHaveCount(0,{timeout:15_000});
    }
    // The Monitor's command exits: Claude Code ends its task, and Claude reports it.
    claudeSays({type:"system",subtype:"background_tasks_changed",tasks:[],uuid:randomUUID(),session_id:"s"});
    claudeSays({type:"system",subtype:"task_notification",task_id:MONITOR.task_id,status:"completed",output_file:"",summary:"Watch the build log ended",uuid:randomUUID(),session_id:"s"});
    wake("The build finished.");
    await expect(page.getByText("The build finished.",{exact:true})).toBeVisible({timeout:15_000});
    await expect.poll(alerts).toEqual(["Trebell Code finished","Trebell Code finished"]);
    await expect(stop).toHaveCount(0,{timeout:15_000});
    expect(await alerts(),"the two lines between sent none").toEqual(["Trebell Code finished","Trebell Code finished"]);
  }finally{await harness.close()}
});
