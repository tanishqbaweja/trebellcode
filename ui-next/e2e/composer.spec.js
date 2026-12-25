import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";

// The composer, part 1 (U1-10, docs/ui-spec/04-composer.md: COMPOSER-PARTS-01, COMPOSER-TEXT-01, COMPOSER-KEYS-01, COMPOSER-DRAFT-01,
// COMPOSER-ATTACH-01, COMPOSER-PASTE-01, COMPOSER-SEND-01 and COMPOSER-CONTEXT-01; the composer's place, LAYOUT-COMPOSER-01; the button's
// Stop, CONV-STOP-01; and PERF-P3) on the gallery's composer page (ui-next/src/gallery/composer/ComposerPage.tsx): the composer docked
// under a thread's conversation, with the drafts of th-forty (40 turns) and th-twenty in project "parser", of th-general (a General chat)
// and of the start screen's new draft. The threads are read through the timeline adapter from the gallery's stand-in for the server. The
// page hands each send to a send of its own that goes to the stand-in as a submit, and keeps each Stop, Compact and Configure pressed; its
// files go to the server's attachment routes, which a test may hold or fail. Each test is named by the spec item and the check it holds;
// a check whose other half belongs to a later item (the menus, what a send answers) says which part it holds. The pickers themselves are
// composer-pickers.spec.js' (U1-13a). The page's controls are window.__tbComposer.

const PAGE="/next/gallery/composer";
const DRAFTS_KEY="trebell-next:drafts";

const input=page=>hook(page,"composer.input");
const sendButton=page=>hook(page,"composer.send");
const stopButton=page=>hook(page,"turn.stop");
const chips=page=>hook(page,"composer.chip");
const note=(page,kind)=>page.locator(`[data-tb="composer.note"][data-tb-kind="${kind}"]`);
const place=(page,id)=>page.locator(`[data-tb="gallery.composer.place"][data-tb-place="${id}"]`);
const driver=(page,call,...args)=>page.evaluate(([call,args])=>window.__tbComposer[call](...args),[call,args]);
const sends=page=>driver(page,"sends");
const submits=page=>page.evaluate(()=>window.__tbComposer.sent().filter(request=>request.method==="trebell/turn/submit"));

async function frames(page,count=2){for(let index=0;index<count;index+=1)await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())))}

async function openPage(page,shown="th-forty"){
  await page.goto(PAGE);
  await expect(hook(page,"composer")).toBeVisible();
  if(shown!=="th-forty")await openPlace(page,shown);
  else await expect.poll(()=>page.locator('[data-tb="conv.scroller"] [data-tb-row-id]').count(),{message:"th-forty's rows"}).toBeGreaterThan(0);
}
async function openPlace(page,id){
  await place(page,id).click();
  await expect(place(page,id)).toHaveAttribute("aria-current","true");
  await expect(hook(page,"composer")).toHaveAttribute("data-tb-draft",id==="new"?"new":`thread:${id}`);
}
// A key held down for about 1 s: its press, then the repeats the system sends while it is held, then its release.
async function holdKey(page,key){
  await page.keyboard.down(key);
  for(let repeat=0;repeat<30;repeat+=1){await page.waitForTimeout(33);await page.keyboard.down(key)}
  await page.keyboard.up(key);
  await frames(page);
}
// Files dropped on the composer as the browser hands them over: each {name, size, type}, its contents that many bytes.
const dropFiles=(page,files)=>hook(page,"composer").evaluate((node,files)=>{
  const data=new DataTransfer();
  for(const {name,size,type} of files)data.items.add(new File([new Uint8Array(size).fill(65)],name,{type}));
  node.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:data}));
},files);
// A paste as the browser makes it: the paste event, then, when the composer leaves it to the browser, the text put in at the caret.
const paste=(page,{text="",html="",files=[]})=>input(page).evaluate((node,{text,html,files})=>{
  node.focus();
  const data=new DataTransfer();
  if(text)data.setData("text/plain",text);
  if(html)data.setData("text/html",html);
  for(const {name,size,type} of files)data.items.add(new File([new Uint8Array(size).fill(66)],name,{type}));
  if(node.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}))&&text)document.execCommand("insertText",false,text);
},{text,html,files});
// The person picks files with Attach files: the browser's own file chooser, as a tab without the desktop bridge has.
async function pickFiles(page,files){
  const chooser=page.waitForEvent("filechooser");
  await hook(page,"composer.attach").click();
  await (await chooser).setFiles(files.map(({name,size,type})=>({name,mimeType:type,buffer:Buffer.alloc(size,67)})));
}
// Holds the server's answers to one attachment route until release() is called.
async function holdRoute(page,route){
  let release=()=>{};
  const held=new Promise(resolve=>{release=resolve});
  await page.route(`**/api/attachments/${route}`,async request=>{await held;await request.fallback()});
  return ()=>release();
}
const storedDrafts=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)??"{}").drafts??{},DRAFTS_KEY);

test("COMPOSER-PARTS-01 a: in a Native thread of project parser the footer reads Attach files, Trebell Native and GPT-5.6, Thinking, Supervised, This folder, the context meter and Send, in that order, with Speed after Thinking on a model that has it",async({page})=>{
  await openPage(page);
  const FOOTER=["composer.attach","composer.model","composer.thinking","composer.speed","composer.access","composer.workspace","composer.context","composer.send"];
  const order=()=>page.evaluate(names=>[...document.querySelectorAll('[data-tb="composer"] [data-tb]')].map(element=>element.dataset.tb).filter(name=>names.includes(name)),FOOTER);
  expect(await order()).toEqual(["composer.attach","composer.model","composer.thinking","composer.access","composer.workspace","composer.context","composer.send"]);
  await expect(hook(page,"composer.attach")).toHaveAccessibleName("Attach files");
  await expect(hook(page,"composer.model")).toHaveText("Trebell Native, GPT-5.6");
  await expect(hook(page,"composer.thinking")).toHaveText("Thinking Default");
  await expect(hook(page,"composer.access")).toHaveAccessibleName("Access Supervised");
  await expect(hook(page,"composer.workspace")).toHaveText("This folder");
  await expect(hook(page,"composer.context")).toContainText("Context");
  await expect(sendButton(page)).toHaveText("Send");
  // The workspace is a label that opens nothing.
  expect(await hook(page,"composer.workspace").evaluate(element=>element.tagName)).not.toBe("BUTTON");
  // The footer's controls are reached with Tab in reading order inside the composer.
  const tabs=async count=>{
    await input(page).focus();
    const reached=[];
    for(let press=0;press<count;press+=1){await page.keyboard.press("Tab");reached.push(await page.evaluate(()=>document.activeElement?.dataset.tb??null))}
    return reached;
  };
  expect(await tabs(6)).toEqual(["composer.attach","composer.model","composer.thinking","composer.access","composer.context","composer.send"]);
  // GPT-6 Luna, which OpenAI serves faster for more, has Speed, after Thinking.
  await hook(page,"composer.model").click();
  await page.locator('[data-tb="composer.model.option"][data-tb-model="gpt-6-luna"]').click();
  await expect(hook(page,"composer.model")).toHaveText("Trebell Native, GPT-6 Luna");
  expect(await order()).toEqual(FOOTER);
  await expect(hook(page,"composer.thinking")).toHaveText("Thinking Max");
  await expect(hook(page,"composer.speed")).toHaveText("Speed Standard");
  expect(await tabs(7)).toEqual(["composer.attach","composer.model","composer.thinking","composer.speed","composer.access","composer.context","composer.send"]);
});

test("COMPOSER-PARTS-01 b: a General chat's footer has no workspace",async({page})=>{
  await openPage(page);
  await expect(hook(page,"composer.workspace")).toHaveCount(1);
  await openPlace(page,"th-general");
  await expect(hook(page,"composer.workspace")).toHaveCount(0);
  await expect(hook(page,"composer.attach")).toBeVisible();
  await expect(sendButton(page)).toBeVisible();
});

test("COMPOSER-PARTS-01 c: with nothing to say the composer has no note line, empty or with a draft",async({page})=>{
  await openPage(page);
  await expect(hook(page,"composer.note")).toHaveCount(0);
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(hook(page,"composer.note")).toHaveCount(0);
});

test("COMPOSER-TEXT-01: the empty text box shows its hint and reads in the text's own direction, and the draft keeps its line breaks",async({page})=>{
  await openPage(page);
  await expect(input(page)).toHaveAttribute("placeholder","Type a message, / for commands, @ for files");
  await expect(input(page)).toHaveAttribute("dir","auto");
  await input(page).click();
  await page.keyboard.type("first");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("third");
  await expect(input(page)).toHaveValue("first\n\nthird");
});

test("COMPOSER-TEXT-01 a: a draft of 200,001 characters turns Send off, the note line says it is 1 character over the limit, and Enter sends nothing and shows no failure",async({page})=>{
  await openPage(page);
  await input(page).fill("x".repeat(200_001));
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","too-long");
  const words="The message is 1 character over the limit of 200,000. Shorten it or attach it as a file.";
  await expect(note(page,"too-long")).toHaveText(words);
  await expect(sendButton(page)).toHaveAttribute("title",words);
  await input(page).press("End");
  await input(page).press("Enter");
  await frames(page);
  expect(await sends(page)).toEqual([]);
  await expect(input(page)).toHaveValue("x".repeat(200_001));
  await expect(hook(page,"composer.note")).toHaveCount(1);
  // The draft is never cut: shortened by one character, it can go.
  await input(page).press("Backspace");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(hook(page,"composer.note")).toHaveCount(0);
});

test("COMPOSER-TEXT-01 b (the composer's part; the bubble's own rules are CONV-MSG-01's): a draft of three lines goes with its three lines, and its message shows them",async({page})=>{
  await openPage(page);
  await input(page).click();
  await page.keyboard.type("one");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("two");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("three");
  await page.keyboard.press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0]).toMatchObject({place:"th-forty",text:"one\ntwo\nthree",followUp:null});
  expect((await submits(page))[0].params.draft.text).toBe("one\ntwo\nthree");
  const bubble=page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').last().locator("[data-tb-data]");
  await expect(bubble).toHaveText("one\ntwo\nthree",{useInnerText:true});
  await expect(input(page)).toHaveValue("");
});

test("COMPOSER-KEYS-01 a: Shift+Enter and more typing give the draft two lines, and nothing is sent",async({page})=>{
  await openPage(page);
  await input(page).click();
  await page.keyboard.type("Add a test");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("for the offsets");
  await expect(input(page)).toHaveValue("Add a test\nfor the offsets");
  await frames(page);
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-KEYS-01 b: Enter that ends an input method's composition of 日本 sends nothing, and the draft reads 日本",async({page})=>{
  await openPage(page);
  await input(page).click();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition",{text:"日本",selectionStart:2,selectionEnd:2});
  await expect(input(page)).toHaveValue("日本");
  // The input method takes Enter to end the composition: the page sees Enter while the composition is on (isComposing, key code 229),
  // then the committed text.
  const seen=await input(page).evaluate(node=>{const keys=[];node.addEventListener("keydown",event=>keys.push({key:event.key,composing:event.isComposing,keyCode:event.keyCode}),{once:true});window.__tbKeys=keys;return true});
  expect(seen).toBe(true);
  await cdp.send("Input.dispatchKeyEvent",{type:"rawKeyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:229,nativeVirtualKeyCode:229});
  await cdp.send("Input.insertText",{text:"日本"});
  await cdp.send("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
  expect(await page.evaluate(()=>window.__tbKeys)).toEqual([{key:"Enter",composing:true,keyCode:229}]);
  await frames(page);
  await expect(input(page)).toHaveValue("日本");
  expect(await sends(page)).toEqual([]);
  // Once the composition has ended, Enter sends.
  await page.keyboard.press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0].text).toBe("日本");
});

test("COMPOSER-KEYS-01 c: Enter held for 1 s sends one submit, and its repeats leave no line behind",async({page})=>{
  await openPage(page);
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await holdKey(page,"Enter");
  await expect.poll(()=>submits(page)).toHaveLength(1);
  await page.waitForTimeout(300);
  expect(await submits(page)).toHaveLength(1);
  expect(await sends(page)).toHaveLength(1);
  await expect(input(page)).toHaveValue("");
  // Ctrl+Enter does what Enter does in M1.
  await page.keyboard.type("And the columns");
  await page.keyboard.press("Control+Enter");
  await expect.poll(()=>sends(page)).toHaveLength(2);
});

test("COMPOSER-DRAFT-01 a: Fix A typed in one thread and Fix B in another each stay with their thread through switches and a reload",async({page})=>{
  await openPage(page);
  await input(page).click();
  await page.keyboard.type("Fix A");
  await openPlace(page,"th-twenty");
  await expect(input(page)).toHaveValue("");
  await input(page).click();
  await page.keyboard.type("Fix B");
  await openPlace(page,"th-forty");
  await expect(input(page)).toHaveValue("Fix A");
  await openPlace(page,"th-twenty");
  await expect(input(page)).toHaveValue("Fix B");
  await page.reload();
  await expect(hook(page,"composer")).toBeVisible();
  await openPlace(page,"th-forty");
  await expect(input(page)).toHaveValue("Fix A");
  await openPlace(page,"th-twenty");
  await expect(input(page)).toHaveValue("Fix B");
  expect(Object.fromEntries(Object.entries(await storedDrafts(page)).map(([key,draft])=>[key,draft.text]))).toEqual({"thread:th-forty":"Fix A","thread:th-twenty":"Fix B"});
});

test("COMPOSER-DRAFT-01 b: with a send on its way in thread A, thread B's composer is free and its own, and B's send goes to B",async({page})=>{
  await openPage(page);
  await driver(page,"holdSends",true);
  await input(page).click();
  await page.keyboard.type("Fix A");
  await page.keyboard.press("Enter");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await page.keyboard.type("and the docs");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","sending");
  await expect(sendButton(page)).toHaveAttribute("title","A message is being sent");
  await openPlace(page,"th-twenty");
  await expect(input(page)).toHaveValue("");
  await input(page).click();
  await page.keyboard.type("Fix B");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await page.keyboard.press("Enter");
  await expect.poll(()=>submits(page)).toHaveLength(2);
  expect((await submits(page)).map(request=>[request.params.target.threadId,request.params.draft.text])).toEqual([["th-forty","Fix A"],["th-twenty","Fix B"]]);
  // A's composer still holds what was typed there while its send was on its way.
  await openPlace(page,"th-forty");
  await expect(input(page)).toHaveValue("and the docs");
  await driver(page,"releaseSends");
  await expect(sendButton(page)).toHaveAttribute("data-tb-mode","queue");
});

test("COMPOSER-DRAFT-01 b: a file attached in two threads is each one's own: a send of the one takes its own along and leaves the other's chip where it is",async({page})=>{
  await openPage(page);
  await driver(page,"holdSends",true);
  const file={name:"log.txt",size:2048,type:"text/plain"};
  const attached=page.locator('[data-tb="composer.chip"][data-tb-state="attached"]');
  await pickFiles(page,[file]);
  await expect(attached).toHaveCount(1);
  await input(page).click();
  await page.keyboard.type("Fix A");
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveCount(0);
  await openPlace(page,"th-twenty");
  await expect(chips(page)).toHaveCount(0);
  await pickFiles(page,[file]);
  await expect(attached).toHaveCount(1);
  // The first thread's turn starts meanwhile.
  await driver(page,"releaseSends");
  await openPlace(page,"th-forty");
  await expect(sendButton(page)).toHaveCount(0);
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await expect(chips(page)).toHaveCount(0);
  await openPlace(page,"th-twenty");
  await expect(attached).toHaveCount(1);
  await expect(chips(page)).toContainText("log.txt");
  await input(page).click();
  await page.keyboard.type("Fix B");
  await page.keyboard.press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(2);
  expect((await sends(page)).map(sent=>[sent.place,sent.text,sent.attachments.map(file=>file.name)])).toEqual([["th-forty","Fix A",["log.txt"]],["th-twenty","Fix B",["log.txt"]]]);
});

test("COMPOSER-SENT-01 a: what is typed, pasted and attached while a send is on its way stays in the composer once its turn starts, as the next message, and goes with the next press",async({page})=>{
  await openPage(page);
  await driver(page,"holdSends",true);
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await page.keyboard.press("Enter");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await page.keyboard.type("and the docs");
  await paste(page,{files:[{name:"screenshot.png",size:2048,type:"image/png"}]});
  await pickFiles(page,[{name:"notes.txt",size:300,type:"text/plain"}]);
  const attached=page.locator('[data-tb="composer.chip"][data-tb-state="attached"]');
  await expect(attached).toHaveCount(2);
  expect(await sends(page)).toHaveLength(1);
  await driver(page,"releaseSends");
  await expect(sendButton(page)).toHaveAttribute("data-tb-mode","queue");
  await expect(input(page)).toHaveValue("and the docs");
  await expect(attached).toHaveText([/screenshot\.png/,/notes\.txt/]);
  await input(page).press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(2);
  const [first,next]=await sends(page);
  expect([first.text,first.attachments]).toEqual(["Fix the offsets",[]]);
  expect([next.text,next.followUp,next.attachments.map(file=>file.name)]).toEqual(["and the docs","queue",["screenshot.png","notes.txt"]]);
});

test("COMPOSER-DRAFT-01 c: a file attached in the new draft shows only in the new draft's composer",async({page})=>{
  await openPage(page,"new");
  await pickFiles(page,[{name:"log.txt",size:2048,type:"text/plain"}]);
  await expect(chips(page)).toHaveCount(1);
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await openPlace(page,"th-forty");
  await expect(chips(page)).toHaveCount(0);
  await openPlace(page,"new");
  await expect(chips(page)).toHaveCount(1);
  await expect(chips(page)).toContainText("log.txt");
});

test("COMPOSER-DRAFT-01: the stored drafts name each attached file by its path on the server and hold none of its contents, and an emptied draft is gone",async({page})=>{
  await openPage(page);
  await input(page).click();
  await page.keyboard.type("See the log");
  await pickFiles(page,[{name:"server.log",size:4096,type:"text/plain"}]);
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect.poll(async()=>(await storedDrafts(page))["thread:th-forty"]?.files?.length??0).toBe(1);
  const stored=await page.evaluate(key=>localStorage.getItem(key),DRAFTS_KEY);
  const draft=JSON.parse(stored).drafts["thread:th-forty"];
  // The stored draft holds these fields and no others, so no field can carry the file's contents, raw or as the base64 it is read as.
  expect(draft).toEqual({text:"See the log",files:[{name:"server.log",kind:"file",path:expect.stringMatching(/server\.log$/),mime:"text/plain",size:4096}],chips:[]});
  expect(stored).not.toContain("CCCC");
  expect(stored).not.toContain(Buffer.alloc(3,67).toString("base64"));
  // Emptied, the draft leaves the browser.
  await hook(page,"composer.chipRemove").click();
  await input(page).fill("");
  await expect.poll(async()=>Object.keys(await storedDrafts(page))).toEqual([]);
});

test("COMPOSER-ATTACH-01 a: a 12 MB PNG and a 1 MB text file dropped together: the PNG is refused by its name with the 10 MB limit and the text file attaches",async({page})=>{
  await openPage(page);
  const uploads=[];
  page.on("request",request=>{if(request.url().endsWith("/api/attachments/blob"))uploads.push(request.postDataJSON()?.name)});
  await dropFiles(page,[{name:"shot.png",size:12*1024*1024,type:"image/png"},{name:"notes.txt",size:1024*1024,type:"text/plain"}]);
  await expect(note(page,"attach")).toHaveText("shot.png is over 10 MB, the most an image can be.");
  await expect(chips(page)).toHaveCount(1);
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached",{timeout:15_000});
  await expect(chips(page)).toContainText("notes.txt");
  await expect(chips(page)).toHaveAttribute("data-tb-file-kind","file");
  expect(uploads).toEqual(["notes.txt"]);
});

test("COMPOSER-ATTACH-01 b: a dropped folder is named in the note line as a folder, and no chip shows",async({page})=>{
  // A person's drop of a folder from the file manager cannot be made from a test: the page's drop items call "assets" a directory.
  await page.addInitScript(()=>{
    const entry=DataTransferItem.prototype.webkitGetAsEntry;
    DataTransferItem.prototype.webkitGetAsEntry=function(){return this.getAsFile()?.name==="assets"?{isDirectory:true,isFile:false,name:"assets"}:entry.call(this)};
  });
  await openPage(page);
  await dropFiles(page,[{name:"assets",size:0,type:""}]);
  await expect(note(page,"attach")).toHaveText("assets is a folder, which cannot be attached.");
  await expect(chips(page)).toHaveCount(0);
  // A folder dropped with a file: the folder is named and the file attaches.
  await dropFiles(page,[{name:"assets",size:0,type:""},{name:"readme.md",size:300,type:"text/markdown"}]);
  await expect(note(page,"attach")).toHaveText("assets is a folder, which cannot be attached.");
  await expect(chips(page)).toHaveCount(1);
  await expect(chips(page)).toContainText("readme.md");
});

test("COMPOSER-ATTACH-01: a dropped file the browser cannot read is named with why before anything is sent, and leaves no chip",async({page})=>{
  // Reading "locked.txt" fails as a file the system no longer lets the browser read.
  const reason="The requested file could not be read, typically due to permission problems that have occurred after a reference to a file was acquired.";
  await page.addInitScript(reason=>{
    const read=FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL=function(file){
      if(file?.name!=="locked.txt")return read.call(this,file);
      Object.defineProperty(this,"error",{configurable:true,value:new DOMException(reason,"NotReadableError")});
      setTimeout(()=>this.dispatchEvent(new ProgressEvent("error")),20);
    };
  },reason);
  await openPage(page);
  await dropFiles(page,[{name:"locked.txt",size:40,type:"text/plain"},{name:"plan.md",size:40,type:"text/markdown"}]);
  await expect(note(page,"attach")).toHaveText(`Could not read locked.txt. ${reason}`);
  await expect(chips(page)).toHaveCount(1);
  await expect(chips(page)).toContainText("plan.md");
  expect(await sends(page)).toEqual([]);
});

test("COMPOSER-ATTACH-01: a file the server cannot keep is named in the note line with the server's reason, and leaves no chip behind",async({page})=>{
  await page.route("**/api/attachments/blob",route=>route.fulfill({status:413,contentType:"application/json",body:JSON.stringify({error:"Attachment is larger than 50 MB"})}));
  await openPage(page);
  await pickFiles(page,[{name:"dump.bin",size:100,type:"application/octet-stream"}]);
  await expect(note(page,"attach")).toHaveText("Could not attach dump.bin. Attachment is larger than 50 MB");
  await expect(chips(page)).toHaveCount(0);
});

test("COMPOSER-ATTACH-01 c: a double click on the first chip's remove button removes only the first chip, and the keyboard is on the second chip's remove button",async({page})=>{
  await openPage(page);
  await pickFiles(page,[{name:"first.txt",size:10,type:"text/plain"},{name:"second.txt",size:10,type:"text/plain"}]);
  await expect(page.locator('[data-tb="composer.chip"][data-tb-state="attached"]')).toHaveCount(2);
  await hook(page,"composer.chipRemove").first().dblclick();
  await frames(page);
  await expect(chips(page)).toHaveCount(1);
  await expect(chips(page)).toContainText("second.txt");
  await expect(hook(page,"composer.chipRemove")).toBeFocused();
  await expect(hook(page,"composer.chipRemove")).toHaveAccessibleName("Remove second.txt");
});

test("COMPOSER-ATTACH-01 c (held Enter): Enter held on a chip's remove button removes that chip alone, and the last chip's removal gives the keyboard to the chip before it, then to the text box",async({page})=>{
  await openPage(page);
  await pickFiles(page,["a.txt","b.txt","c.txt"].map(name=>({name,size:10,type:"text/plain"})));
  await expect(page.locator('[data-tb="composer.chip"][data-tb-state="attached"]')).toHaveCount(3);
  await hook(page,"composer.chipRemove").first().focus();
  await holdKey(page,"Enter");
  await expect(chips(page)).toHaveCount(2);
  await expect(hook(page,"composer.chipRemove").first()).toBeFocused();
  await hook(page,"composer.chipRemove").last().focus();
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveCount(1);
  await expect(hook(page,"composer.chipRemove")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveCount(0);
  await expect(input(page)).toBeFocused();
});

test("COMPOSER-ATTACH-01 d: with 98 files attached, 5 more add 2, and the note line says 3 were left out",async({page})=>{
  await page.addInitScript(key=>{
    if(localStorage.getItem(key))return;
    const files=Array.from({length:98},(_,index)=>({name:`held-${index}.txt`,kind:"file",path:`/attachments/held-${index}.txt`,mime:"text/plain",size:10}));
    localStorage.setItem(key,JSON.stringify({drafts:{"thread:th-forty":{text:"",files,chips:[]}}}));
  },DRAFTS_KEY);
  await openPage(page);
  await expect(chips(page)).toHaveCount(98);
  await pickFiles(page,["a","b","c","d","e"].map(name=>({name:`${name}.txt`,size:10,type:"text/plain"})));
  await expect(note(page,"attach")).toHaveText("A message holds up to 100 files, so 3 were left out.");
  await expect(chips(page)).toHaveCount(100);
  await expect(page.locator('[data-tb="composer.chip"][data-tb-state="attached"]')).toHaveCount(100);
  // The chips take at most a quarter of the composer's tallest height (a tenth of the main column) and scroll inside it.
  const list=chips(page).first().locator("xpath=..");
  const [box,main]=await Promise.all([list.boundingBox(),hook(page,"gallery.composer.main").boundingBox()]);
  expect(box.height).toBeLessThanOrEqual(main.height*0.1+1);
  expect(await list.evaluate(element=>element.scrollHeight>element.clientHeight)).toBe(true);
});

test("COMPOSER-ATTACH-01 e and COMPOSER-SEND-01 b: in a tab with no desktop bridge, Attach files opens the browser's picker; the chip reads Uploading and Send waits for it with its reason until it is in",async({page})=>{
  await openPage(page);
  expect(await page.evaluate(()=>"trebellDesktop" in window)).toBe(false);
  const release=await holdRoute(page,"blob");
  await input(page).click();
  await page.keyboard.type("Here are the notes");
  await pickFiles(page,[{name:"notes.txt",size:3000,type:"text/plain"}]);
  await expect(chips(page)).toHaveAttribute("data-tb-state","uploading");
  await expect(chips(page)).toContainText("Uploading");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","uploading");
  await expect(sendButton(page)).toHaveAttribute("title","Waiting for the attached files to upload");
  await expect(sendButton(page)).toHaveAccessibleName("Waiting for the attached files to upload");
  await input(page).press("Enter");
  await frames(page);
  expect(await sends(page)).toEqual([]);
  await expect(input(page)).toHaveValue("Here are the notes");
  release();
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(chips(page)).not.toContainText("Uploading");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  const [sent]=await sends(page);
  expect(sent.text).toBe("Here are the notes");
  expect(sent.attachments).toHaveLength(1);
  expect(sent.attachments[0]).toMatchObject({name:"notes.txt",mime:"text/plain",size:3000});
  await expect(chips(page)).toHaveCount(0);
});

test("COMPOSER-PASTE-01 a: 40,000 characters pasted leave the draft as it was and attach as Pasted text with its size",async({page})=>{
  await openPage(page);
  const texts=[];
  page.on("request",request=>{if(request.url().endsWith("/api/attachments/text"))texts.push(request.postDataJSON())});
  await input(page).click();
  await page.keyboard.type("Before ");
  await paste(page,{text:"p".repeat(40_000)});
  await expect(chips(page)).toHaveAttribute("data-tb-file-kind","pasted");
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(chips(page)).toContainText("Pasted text");
  await expect(chips(page)).toContainText("39 KB");
  await expect(input(page)).toHaveValue("Before ");
  expect(texts.map(body=>body.text.length)).toEqual([40_000]);
});

test("COMPOSER-PASTE-01 b: with the text route failing, 40,000 pasted characters go into the draft at the caret, and the note line says they could not be attached",async({page})=>{
  await page.route("**/api/attachments/text",route=>route.fulfill({status:500,contentType:"application/json",body:JSON.stringify({error:"The attachments folder is read only"})}));
  await openPage(page);
  await input(page).click();
  await page.keyboard.type("Start end");
  for(let back=0;back<3;back+=1)await page.keyboard.press("ArrowLeft");
  await paste(page,{text:"q".repeat(40_000)});
  await expect(note(page,"paste")).toHaveText("Could not attach the pasted text, so it is in the message instead. The attachments folder is read only");
  await expect(input(page)).toHaveValue(`Start ${"q".repeat(40_000)}end`);
  await expect(chips(page)).toHaveCount(0);
});

test("COMPOSER-PASTE-01: a paste that would take the draft past 200,000 characters attaches as Pasted text, and a short paste goes in at the caret",async({page})=>{
  await openPage(page);
  await input(page).fill("r".repeat(190_000));
  await input(page).press("End");
  await paste(page,{text:"s".repeat(10_001)});
  await expect(chips(page)).toHaveAttribute("data-tb-file-kind","pasted");
  await expect(input(page)).toHaveValue("r".repeat(190_000));
  await input(page).fill("Fix ");
  await input(page).press("End");
  await paste(page,{text:"the offsets"});
  await expect(input(page)).toHaveValue("Fix the offsets");
  await expect(chips(page)).toHaveCount(1);
});

test("COMPOSER-PASTE-01: a copy from an office suite, its text, its HTML and a picture of the copied cells, pastes as text and attaches no picture",async({page})=>{
  await openPage(page);
  const uploads=[];
  page.on("request",request=>{if(/\/api\/attachments\//.test(request.url()))uploads.push(request.url())});
  const cells="Name\tTotal\nOffsets\t42";
  const html='<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><body><table><tr><td>Name</td><td>Total</td></tr><tr><td>Offsets</td><td>42</td></tr></table></body></html>';
  await paste(page,{text:cells,html,files:[{name:"image.png",size:2048,type:"image/png"}]});
  await expect(input(page)).toHaveValue(cells);
  await frames(page,4);
  await expect(chips(page)).toHaveCount(0);
  expect(uploads).toEqual([]);
  // A picture pasted alone attaches as an image.
  await paste(page,{files:[{name:"screenshot.png",size:2048,type:"image/png"}]});
  await expect(chips(page)).toHaveAttribute("data-tb-file-kind","image");
  await expect(chips(page)).toHaveAttribute("data-tb-state","attached");
  await expect(input(page)).toHaveValue(cells);
});

test("COMPOSER-SEND-01 a: until the socket is ready Send reads Connecting, off, its reason in its tooltip and its name; Enter sends nothing and the draft stays; once ready Send is on",async({page})=>{
  await openPage(page);
  await driver(page,"connect",false);
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await expect(sendButton(page)).toHaveText("Connecting");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","connecting");
  await expect(sendButton(page)).toHaveAttribute("aria-disabled","true");
  await expect(sendButton(page)).toHaveAttribute("title","Connecting to Trebell's server");
  await expect(sendButton(page)).toHaveAccessibleName("Connecting to Trebell's server");
  await page.keyboard.press("Enter");
  // A press on Send while it is off does nothing (Playwright takes an aria-disabled button as disabled, so the click is forced).
  await sendButton(page).click({force:true});
  await frames(page);
  expect(await sends(page)).toEqual([]);
  await expect(input(page)).toHaveValue("Fix the offsets");
  await driver(page,"connect",true);
  await expect(sendButton(page)).toHaveText("Send");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(sendButton(page)).not.toHaveAttribute("aria-disabled");
  await sendButton(page).click();
  await expect.poll(()=>sends(page)).toHaveLength(1);
});

test("COMPOSER-SEND-01 c (the composer's part; the models' read is COMPOSER-MODEL-01's): models that failed to load turn Send off, and the note line gives the server's reason with Configure",async({page})=>{
  await openPage(page);
  await driver(page,"models","failed","The provider answered 503: Service Unavailable");
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","no-models");
  await expect(sendButton(page)).toHaveAttribute("title","Could not load the models of Trebell Native.");
  await expect(note(page,"models")).toHaveText("Could not load the models of Trebell Native. The provider answered 503: Service Unavailable Configure");
  await hook(page,"composer.configure").dblclick();
  expect(await driver(page,"configures")).toBe(1);
  await input(page).press("Enter");
  expect(await sends(page)).toEqual([]);
  await driver(page,"models","empty","");
  await expect(note(page,"models")).toHaveText("Trebell Native has no models to offer. Configure");
  await driver(page,"models","loading","");
  await expect(note(page,"models")).toHaveCount(0);
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","models-loading");
  await expect(sendButton(page)).toHaveAttribute("title","Loading the models");
  await driver(page,"models","ready","");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
});

test("COMPOSER-SEND-01 f: Enter while the models load waits for them, says so and sends once by itself, and a changed text or a list that fails ends the wait and keeps the draft",async({page})=>{
  await openPage(page);
  await driver(page,"models","loading","");
  await input(page).fill("Fix the offsets");
  await expect(sendButton(page)).toHaveText("Send");
  await input(page).press("Enter");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","waiting");
  await expect(sendButton(page)).toHaveText("Waiting");
  await expect(sendButton(page)).toHaveAttribute("title","Sends once the models are loaded");
  // The text changed: it goes with the next press, not with this one.
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
  await driver(page,"models","ready","");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  expect(await sends(page)).toEqual([]);
  // Without the settings nobody knows what a send would go with, so a press waits for nothing and does nothing.
  await driver(page,"settings",null);
  await driver(page,"models","loading","");
  await input(page).press("Enter");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
  await driver(page,"models","ready","");
  await driver(page,"settings",{defaultPermissionMode:"supervised",defaultModel:null});
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  expect(await sends(page)).toEqual([]);
  // The list fails, or comes, once the button was pressed.
  for(const comes of ["failed","ready"]){
    await driver(page,"models","loading","");
    await expect(sendButton(page)).toHaveAttribute("data-tb-reason","models-loading");
    await sendButton(page).click({force:true});
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","waiting");
    await expect(input(page)).toBeFocused();
    await driver(page,"models",comes,comes==="failed"?"The provider answered 503: Service Unavailable":"");
    if(comes==="failed"){
      await expect(sendButton(page)).toHaveAttribute("data-tb-state","off");
      await expect(input(page)).toHaveValue("Fix the offsets!");
      expect(await sends(page)).toEqual([]);
    }
  }
  await expect.poll(()=>sends(page)).toHaveLength(1);
  await expect(input(page)).toHaveValue("");
});

test("COMPOSER-SEND-01 d: a double click on Send sends one trebell/turn/submit, and the Stop that comes under the pointer is not pressed",async({page})=>{
  await openPage(page);
  await driver(page,"holdSends",true);
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await sendButton(page).dblclick();
  await expect.poll(()=>submits(page)).toHaveLength(1);
  await page.waitForTimeout(300);
  expect(await submits(page)).toHaveLength(1);
  expect(await driver(page,"stops")).toEqual([]);
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
});

test("COMPOSER-SEND-01: Send is off with its reason for an empty draft and while the harness switches, and Send's reason is in its tooltip and its name",async({page})=>{
  await openPage(page);
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","empty");
  await expect(sendButton(page)).toHaveAttribute("title","Type a message or attach a file to send");
  await expect(sendButton(page)).toHaveAccessibleName("Type a message or attach a file to send");
  await input(page).click();
  await page.keyboard.type("   ");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","empty");
  await page.keyboard.type("Fix");
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await expect(sendButton(page)).not.toHaveAttribute("title");
  await expect(sendButton(page)).toHaveAccessibleName("Send");
});

test("CONV-STOP-01 (the composer's button): with a turn running and the draft empty the button is Stop; a draft makes it Queue, or Steer by the setting; a double click on Stop stops once and it reads Stopping until the turn ends",async({page})=>{
  await openPage(page);
  await driver(page,"turn","th-forty");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await expect(stopButton(page)).toHaveText("Stop");
  await expect(stopButton(page)).toHaveAttribute("title","Stop the turn");
  await expect(sendButton(page)).toHaveCount(0);
  await input(page).click();
  await page.keyboard.type("Then run the tests");
  await expect(stopButton(page)).toHaveCount(0);
  await expect(sendButton(page)).toHaveText("Queue");
  await expect(sendButton(page)).toHaveAttribute("data-tb-mode","queue");
  await expect(sendButton(page)).toHaveAttribute("title","Send after this turn completes");
  await driver(page,"followUp","steer");
  await expect(sendButton(page)).toHaveText("Steer");
  await expect(sendButton(page)).toHaveAttribute("data-tb-mode","steer");
  await expect(sendButton(page)).toHaveAttribute("title","Send into the running turn");
  await page.keyboard.press("Enter");
  await expect.poll(()=>sends(page)).toHaveLength(1);
  expect((await sends(page))[0]).toMatchObject({text:"Then run the tests",followUp:"steer"});
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  expect(await driver(page,"stops")).toEqual([]);
  await stopButton(page).dblclick();
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stopping");
  await expect(stopButton(page)).toHaveText("Stopping");
  await page.waitForTimeout(300);
  expect(await driver(page,"stops")).toEqual(["th-forty"]);
  await stopButton(page).click({force:true});
  expect(await driver(page,"stops")).toEqual(["th-forty"]);
  await driver(page,"finishTurn","th-forty");
  await expect(sendButton(page)).toHaveText("Send");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","empty");
});

test("CONV-STOP-01 d (the composer's part): a Stop the server took reads Stopping in the thread's composer after the person leaves the thread and comes back, and a press then stops nothing more",async({page})=>{
  await openPage(page);
  await driver(page,"turn","th-forty");
  await driver(page,"stopping","th-forty");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stopping");
  await openPlace(page,"th-twenty");
  await openPlace(page,"th-forty");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stopping");
  await stopButton(page).click({force:true});
  expect(await driver(page,"stops")).toEqual([]);
});

test("CONV-STOP-01 e (the composer's part): Stop pressed while the connection is down, by a click and by Enter, says so beside it, stops nothing and stays ready",async({page})=>{
  await openPage(page);
  await driver(page,"turn","th-forty");
  await driver(page,"connect",false);
  await stopButton(page).click();
  await expect(hook(page,"turn.stopNote")).toHaveText("Could not stop the turn: the connection to Trebell's server is down.");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await stopButton(page).focus();
  await page.keyboard.press("Enter");
  expect(await driver(page,"stops")).toEqual([]);
  await driver(page,"connect",true);
  await expect(hook(page,"turn.stopNote")).toHaveCount(0);
  await stopButton(page).click();
  expect(await driver(page,"stops")).toEqual(["th-forty"]);
});

test("CONV-STOP-01 (the composer's part): a Stop pressed before its send's turn exists reads Stopping on into that turn, where a press stops nothing more, and the thread's next send has a Stop of its own",async({page})=>{
  await openPage(page);
  await driver(page,"holdSends",true);
  await input(page).click();
  await page.keyboard.type("Fix the offsets");
  await page.keyboard.press("Enter");
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await stopButton(page).click();
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stopping");
  expect(await driver(page,"stops")).toEqual(["th-forty"]);
  // The gallery's Stop stops nothing, so the send's turn starts, as a turn the server could not cancel in time does (WIRE-SUBMIT-03):
  // the Stop pressed for the send is the turn's, which reads Stopping, and a press then sends no second Stop.
  await driver(page,"releaseSends");
  await expect(page.locator('[data-tb="turn.working"][data-tb-state="working"]')).toHaveCount(1);
  await frames(page);
  expect(await stopButton(page).getAttribute("data-tb-state")).toBe("stopping");
  await stopButton(page).click({force:true});
  await page.waitForTimeout(300);
  expect(await driver(page,"stops")).toEqual(["th-forty"]);
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stopping");
  await driver(page,"finishTurn","th-forty");
  await expect(sendButton(page)).toHaveAttribute("data-tb-reason","empty");
  await input(page).click();
  await page.keyboard.type("And the docs");
  await page.keyboard.press("Enter");
  await expect.poll(()=>submits(page)).toHaveLength(2);
  await expect(stopButton(page)).toHaveAttribute("data-tb-state","stop");
  await stopButton(page).click();
  expect(await driver(page,"stops")).toEqual(["th-forty","th-forty"]);
});

test("COMPOSER-CONTEXT-01 a: after each of three model calls reading 40k, 45k and 49.1k tokens against 272k the meter reads 15%, 17% and 18%, its tooltip ending with the turn's total",async({page})=>{
  await openPage(page);
  const meter=hook(page,"composer.context");
  await expect(meter).toHaveAttribute("data-tb-state","empty");
  expect(await meter.getAttribute("data-tb-share")).toBeNull();
  await driver(page,"turn","th-forty");
  let total=0;
  for(const [input,share] of [[40_000,"15"],[45_000,"17"],[49_100,"18"]]){
    total+=input+1_200;
    await driver(page,"usage","th-forty",{input,window:272_000,total});
    await expect(meter).toHaveAttribute("data-tb-share",share);
    await expect(meter).toContainText(`${share}%`);
    await expect(meter).toHaveAttribute("data-tb-state","reading");
  }
  await expect(meter).toHaveAttribute("title","49.1k of 272k tokens in the last request, 138k in this turn so far\nCompact the thread's context");
});

test("COMPOSER-CONTEXT-01 b: a reading for one thread never moves another's meter, which shows its own reading or none",async({page})=>{
  await openPage(page);
  await driver(page,"usage","th-forty",{input:49_100,window:272_000,total:60_000});
  await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","18");
  await openPlace(page,"th-twenty");
  await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-state","empty");
  await driver(page,"usage","th-twenty",{input:136_000,window:272_000,total:150_000});
  await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","50");
  await driver(page,"usage","th-forty",{input:100_000,window:272_000,total:170_000});
  await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","50");
  await openPlace(page,"th-forty");
  await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","37");
  // With no window known, the meter reads the tokens alone.
  await openPlace(page,"th-general");
  await driver(page,"usage","th-general",{input:49_100,window:null,total:60_000});
  await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-state","reading");
  expect(await hook(page,"composer.context").getAttribute("data-tb-share")).toBeNull();
  await expect(hook(page,"composer.context")).toContainText("49.1k");
  await expect(hook(page,"composer.context")).toHaveAttribute("title","49.1k tokens in the last request, 60.0k in this turn so far\nCompact the thread's context");
});

test("COMPOSER-CONTEXT-01 e, USAGE-COUNT-01: the tooltip ends with what the turn and the thread cost while that is known, follows a price that changes, and has the tokens alone without one",async({page})=>{
  await openPage(page);
  const meter=hook(page,"composer.context"),tip=lines=>expect(meter).toHaveAttribute("title",["49.1k of 272k tokens in the last request, 60.0k in this turn so far",...lines,"Compact the thread's context"].join("\n"));
  const reading={input:49_100,window:272_000,total:60_000},cost=(turn,thread,noPrice=0)=>({turn:{amount:turn,about:turn!==null},thread:{amount:thread,about:true,noPrice}});
  await driver(page,"usage","th-forty",reading);await tip([]);await expect(meter).toHaveAttribute("data-tb-cost","");
  await driver(page,"usage","th-forty",{...reading,cost:cost(.42,3.1)});await tip(["This turn cost about $0.42","This thread cost about $3.10 so far"]);await expect(meter).toHaveAttribute("data-tb-cost","0.42");
  await driver(page,"cost","th-forty",cost(null,2.5,1));await tip(["This thread cost at least $2.50 so far"]);
  await driver(page,"cost","th-forty",null);await tip([]);
});

test("COMPOSER-CONTEXT-01 c: a double click on the meter sends one thread/compact/start, and the compaction's divider shows",async({page})=>{
  await openPage(page);
  await driver(page,"usage","th-forty",{input:49_100,window:272_000,total:60_000});
  await hook(page,"composer.context").dblclick();
  await expect(page.locator('[data-tb="conv.compaction"]')).toHaveCount(1);
  await page.waitForTimeout(300);
  const compacts=await page.evaluate(()=>window.__tbComposer.sent().filter(request=>request.method==="thread/compact/start"));
  expect(compacts).toEqual([{method:"thread/compact/start",params:{threadId:"th-forty"}}]);
});

test("LAYOUT-COMPOSER-01 a: with the thread at its end, a draft that grows from 1 line to 6 keeps the last row wholly in view above the composer",async({page})=>{
  await openPage(page);
  await frames(page,10);
  const composer=hook(page,"layout.composer");
  const before=await composer.boundingBox();
  await input(page).click();
  await page.keyboard.type("Fix the columns");
  for(let line=2;line<=6;line+=1){await page.keyboard.press("Shift+Enter");await page.keyboard.type(`line ${line}`)}
  await frames(page,10);
  const after=await composer.boundingBox();
  expect(after.height-before.height,"the composer grew by five lines").toBeGreaterThan(60);
  const last=await page.evaluate(()=>{
    const el=document.querySelector('[data-tb="conv.scroller"]');
    const rows=[...el.querySelectorAll("[data-tb-row-id]")].map(row=>row.getBoundingClientRect());
    const lastRow=rows.reduce((best,row)=>(row.bottom>best.bottom?row:best));
    const view=el.getBoundingClientRect();
    return {top:lastRow.top-view.top,bottom:lastRow.bottom-view.bottom,lastBottom:lastRow.bottom};
  });
  expect(last.bottom,"the last row ends above the view's bottom").toBeLessThanOrEqual(1);
  expect(last.top,"and starts inside the view").toBeGreaterThanOrEqual(0);
  expect(last.lastBottom,"above the composer").toBeLessThanOrEqual(after.y+0.5);
});

test("LAYOUT-COMPOSER-01 a, COMPOSER-ATTACH-01: ten pictures and a draft of several lines leave the last reply's end and its Copy clear above the composer, and in a thread scrolled up the row being read keeps its place",async({page})=>{
  await openPage(page);
  await frames(page,10);
  const grow=async()=>{
    await pickFiles(page,Array.from({length:10},(_,index)=>({name:`screenshot-${index+1}.png`,size:2048,type:"image/png"})));
    await expect(page.locator('[data-tb="composer.chip"][data-tb-state="attached"]')).toHaveCount(10);
    await input(page).fill("One\nTwo\nThree\nFour");
    await frames(page,10);
  };
  const clear=async()=>{
    for(let left=10;left>0;left-=1){await hook(page,"composer.chipRemove").first().click();await expect(chips(page)).toHaveCount(left-1)}
    await input(page).fill("");
    await frames(page,10);
  };
  await grow();
  const copy=hook(page,"reply.copy").last();
  await expect(copy).toBeInViewport({ratio:.99});
  const [button,composer]=await Promise.all([copy.boundingBox(),hook(page,"layout.composer").boundingBox()]);
  expect(button.y+button.height,"Copy ends above the composer").toBeLessThanOrEqual(composer.y+0.5);
  // What is under the pointer there is Copy itself, not the composer.
  expect(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest("[data-tb]")?.getAttribute("data-tb"),[button.x+button.width/2,button.y+button.height/2])).toBe("reply.copy");
  await clear();
  const scroller=hook(page,"conv.scroller");
  await scroller.hover();
  await page.mouse.wheel(0,-1500);
  await expect(scroller).toHaveAttribute("data-tb-follow","false");
  await frames(page,10);
  const reading=()=>scroller.evaluate(element=>{
    const top=element.getBoundingClientRect().top;
    const row=[...element.querySelectorAll("[data-tb-row-id]")].map(row=>({key:row.dataset.tbRowId,top:row.getBoundingClientRect().top})).filter(row=>row.top>=top).sort((a,b)=>a.top-b.top)[0];
    return row;
  });
  const before=await reading();
  await grow();
  const after=await reading();
  expect(after.key).toBe(before.key);
  expect(Math.abs(after.top-before.top),"the row being read has not moved").toBeLessThanOrEqual(1);
  await expect(scroller).toHaveAttribute("data-tb-follow","false");
});

test("LAYOUT-COMPOSER-01 b: a 60-line draft makes the composer 40% of the main column's height, 12 px above its foot, and its text scrolls inside it",async({page})=>{
  await openPage(page);
  await input(page).fill(Array.from({length:60},(_,index)=>`line ${index+1}`).join("\n"));
  await frames(page,4);
  const [composer,main]=await Promise.all([hook(page,"layout.composer").boundingBox(),hook(page,"gallery.composer.main").boundingBox()]);
  expect(Math.abs(composer.height-main.height*0.4),`${composer.height} of ${main.height}`).toBeLessThanOrEqual(1);
  expect(main.y+main.height-(composer.y+composer.height)).toBeCloseTo(12,0);
  expect(await input(page).evaluate(element=>element.scrollHeight>element.clientHeight+10)).toBe(true);
});

test("PERF-P3 a and b: a 54-character sentence typed at a key every 20 ms in a thread of 40 turns draws the composer at most once a key, nothing else, and restyles at most 12 elements a key",async({page,browser})=>{
  test.setTimeout(60_000);
  await openPage(page);
  await frames(page,10);
  await input(page).click();
  await page.waitForTimeout(500);
  const rows=await page.locator('[data-tb="conv.scroller"] [data-tb-row-id]').count();
  expect(rows,"the conversation draws rows that a redraw would count").toBeGreaterThan(5);
  await driver(page,"resetDraws");
  const cdp=await page.context().newCDPSession(page),{frameTree}=await cdp.send("Page.getFrameTree");
  const typed="Refactor the relay so each chunk updates the live turn";
  expect(typed).toHaveLength(54);
  await browser.startTracing(page,{categories:["devtools.timeline"]});
  await page.keyboard.type(typed,{delay:20});
  await page.waitForTimeout(300);
  const trace=JSON.parse((await browser.stopTracing()).toString("utf8"));
  await expect(input(page)).toHaveValue(typed);
  const draws=await driver(page,"draws");
  const recalcs=(trace.traceEvents||trace).filter(event=>event.name==="UpdateLayoutTree"&&event.args?.beginData?.frame===frameTree.frame.id).map(event=>event.args.elementCount||0);
  const elements=recalcs.reduce((sum,count)=>sum+count,0),elementsPerKey=Number((elements/typed.length).toFixed(1));
  console.log("PERF-P3 typing:",JSON.stringify({keys:typed.length,draws,recalcs:recalcs.length,elements,elementsPerKey,largest:Math.max(0,...recalcs)}));
  expect(draws.composer,"the composer draws at most once a key").toBeLessThanOrEqual(typed.length);
  expect(draws.composer,"and does draw as the person types").toBeGreaterThan(0);
  expect(draws.rows,"the conversation's rows never draw").toBe(0);
  expect(draws.page,"nor does anything else on the page").toBe(0);
  expect(recalcs.length,"the trace has the page's style recalculations").toBeGreaterThanOrEqual(typed.length);
  expect(elementsPerKey).toBeLessThanOrEqual(12);
});

test("COMPONENT-PRESS-01: a held Native Stop cannot stop a different turn after the first one ends",async({page})=>{
  await openPage(page);await driver(page,"turn","th-forty");
  const stop=stopButton(page);await expect(stop).toHaveAttribute("data-tb-state","stop");
  const line=page.locator('[data-tb="turn.working"][data-tb-state="working"]');
  const id=await line.getAttribute("data-tb-turn-id");expect(id).toBeTruthy();
  await stop.focus();await page.keyboard.down("Space");
  try{
    await driver(page,"finishTurn","th-forty");await expect(sendButton(page)).toHaveAttribute("data-tb-reason","empty");
    await driver(page,"turn","th-forty");await expect(stop).toHaveAttribute("data-tb-state","stop");
    await expect(line).toHaveCount(1);expect(await line.getAttribute("data-tb-turn-id")).not.toBe(id);
    await expect(stop).toBeFocused();
  }finally{await page.keyboard.up("Space")}
  await frames(page);expect(await driver(page,"stops")).toEqual([]);expect(await submits(page)).toEqual([]);
  await stop.press("Space");await expect.poll(()=>driver(page,"stops")).toEqual(["th-forty"]);
});

test("COMPONENT-PRESS-01: a held Queue cannot start a separate Native turn when the running turn finishes",async({page})=>{
  await openPage(page);await driver(page,"turn","th-forty");
  const text="Then check this file";await input(page).fill(text);
  const button=sendButton(page);await expect(button).toHaveAttribute("data-tb-mode","queue");
  await button.focus();await page.keyboard.down("Space");
  try{
    await driver(page,"finishTurn","th-forty");await expect(button).toHaveAttribute("data-tb-mode","send");
    await expect(button).toBeFocused();
  }finally{await page.keyboard.up("Space")}
  await frames(page);expect(await submits(page)).toEqual([]);await expect(input(page)).toHaveValue(text);
  await button.press("Space");await expect.poll(()=>submits(page)).toHaveLength(1);
  expect((await sends(page))[0]).toMatchObject({text,followUp:null});
});
