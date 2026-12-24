// The text of a file as Antigravity gets it (WIRE-ACP-02): UTF-8, and the UTF-16 some Windows programs save, never binary data taken for text.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { acpTextFileContent, antigravityPromptParts } from "../src/acp-agent-session.mjs";
import { fileText, utf16Text } from "../src/text-encodings.mjs";

const TEXT="Prüfe Zeile 12:\r\n\tconst größe = 3;\r\n",BOM="\uFEFF",swapped=bytes=>Buffer.from(bytes).swap16();
const FILES={
  "utf-8":Buffer.from(TEXT),"utf-8 with a mark":Buffer.from(BOM+TEXT),
  "utf-16le with a mark":Buffer.from(BOM+TEXT,"utf16le"),"utf-16be with a mark":swapped(Buffer.from(BOM+TEXT,"utf16le")),
  "utf-16le without one":Buffer.from(TEXT,"utf16le"),"utf-16be without one":swapped(Buffer.from(TEXT,"utf16le")),
};
test("WIRE-ACP-02: a file saved as UTF-8 or UTF-16 reads as its text, whichever way round and with or without its mark",()=>{
  for(const [name,bytes] of Object.entries(FILES))assert.equal(fileText(bytes),TEXT,name);
  assert.equal(utf16Text(Buffer.from("Привет, мир: 42\n","utf16le")),"Привет, мир: 42\n");assert.equal(utf16Text(Buffer.from("Приветмир","utf16le")),null,"nothing tells it from binary data without a mark");
  assert.equal(utf16Text(Buffer.from(BOM+"Приветмир","utf16le")),"Приветмир");
});
test("WIRE-ACP-02: binary data is no text, though half its bytes are zero",()=>{
  const samples=[Buffer.from(Int16Array.from({length:600},(_,at)=>at%23)),Buffer.from("89504e470d0a1a0a0000000d49484452","hex"),Buffer.from([0xff,0xfe,0,0]),Buffer.from("a\0b"),Buffer.from([0xd8,0x00,0x00])];
  for(const bytes of samples)assert.equal(fileText(bytes),null,bytes.subarray(0,8).toString("hex"));
  assert.equal(fileText(Buffer.from("a\0b"),{nul:true}),"a\0b");assert.equal(fileText(Buffer.alloc(0)),"");
});
test("WIRE-ACP-02, LEDGER-COMP-123, LEDGER-REQ-51: Antigravity gets an attached UTF-16 file as its text, reads one it opens itself the same way, and gets a file that is no text as a link",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-encodings-"));t.after(()=>rm(root,{recursive:true,force:true}));
  const link=async(name,bytes)=>{const path=join(root,name);await writeFile(path,bytes);return {type:"resource_link",uri:pathToFileURL(path).href,name}};
  const notes=await link("notes.txt",FILES["utf-16le with a mark"]),image=await link("dump.txt",Buffer.from([0,1,2,3,4,5]));
  assert.deepEqual(await antigravityPromptParts([notes,image],{embeddedContext:true}),[{type:"resource",resource:{uri:notes.uri,mimeType:"text/plain",text:TEXT}},image]);
  assert.equal(acpTextFileContent(FILES["utf-16be without one"],"notes.txt"),TEXT);assert.throws(()=>acpTextFileContent(Buffer.from([0,1,2,3]),"dump.bin"),/holds binary data/);
});
