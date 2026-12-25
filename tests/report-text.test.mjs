// What an error keeps and loses on its way into a report (docs/ui-spec/09-settings.md SETTINGS-REPORT-01).
import test from "node:test";
import assert from "node:assert/strict";
import { addressesIn, privateIn } from "../src/people-shapes.mjs";
import { reportText } from "../src/report-text.mjs";

const environment={},said=(text,names=[])=>reportText(text,{environment,names});

test("SETTINGS-REPORT-01 a: an error keeps what went wrong and loses the folders, the addresses, the keys and the names in it",()=>{
  assert.equal(said("Could not open C:\\Users\\ada\\clients\\acme\\db.ts for ada@example.com (key sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJ)").replace(/\(key [^)]*\)/,"(key)"),"Could not open (path) for (address) (key)");
  assert.equal(/abcdefghij/.test(said("key sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJ")),false);
  for(const [text,left] of [
    ["ENOENT: no such file, open 'C:\\Users\\Ada L\\My work\\a b.txt'","ENOENT: no such file, open '(path) b.txt'"],
    ["\\\\server\\share\\acme\\plan.docx is gone.","(path) is gone."],["at Object.<anonymous> (/home/ada/acme/index.js:12:5)","at Object.<anonymous> ((path):12:5)"],["Read ~/acme/notes, then stop.","Read (path), then stop."],
    ["Edited src/acme/billing.ts and clients\\acme.","Edited (path) and (path)."],["Not logged in. Please run /login","Not logged in. Please run /login"],
    ["Accept was application/json or text/plain, not and/or, for openai/gpt-5.6","Accept was application/json or text/plain, not and/or, for openai/gpt-5.6"],
    ["getaddrinfo ENOTFOUND gateway.acme.internal:8443","getaddrinfo ENOTFOUND (address)"],["POST https://ada:pw@gw.acme.com/v1?x=1 answered 502.","POST (address) answered 502."],
    ["connect ECONNREFUSED 10.0.0.5:443 after 14:02:33 on v1.2.3.4","connect ECONNREFUSED (address):443 after 14:02:33 on v1.2.3.4"],["Listening on 127.0.0.1:3210","Listening on 127.0.0.1:3210"],
    ["API Error: 529 Overloaded","API Error: 529 Overloaded"],["",""],
  ])assert.equal(said(text),left,text);
  assert.equal(said("Thread Fix the billing of Acme failed in acme-web for ADA",["ada","Acme","acme-web","Fix the billing of Acme","ab"]),"Thread (name) failed in (name) for (name)");
  assert.equal(said("Adamant and macadamia stay",["ada"]),"Adamant and macadamia stay");
});

test("SETTINGS-PRIVATE-01: addresses of mail and network are found where they stand, and a version, a time and this computer's own are none",()=>{
  const found=text=>addressesIn(text).map(({start,end,kind})=>[kind,text.slice(start,end)]);
  assert.deepEqual(found("Write to ada@example.com or 10.0.0.5, it costs $12.40 (v1.2.3.4 runs)"),[["mail","ada@example.com"],["network","10.0.0.5"]]);
  assert.deepEqual(found("fe80::1ff:fe23:4567:890a%eth0, 2001:0db8:0000:0000:0000:ff00:0042:8329 and 00:1A:2b:3C:4d:5E"),[["network","fe80::1ff:fe23:4567:890a%eth0"],["network","2001:0db8:0000:0000:0000:ff00:0042:8329"],["network","00:1A:2b:3C:4d:5E"]]);
  assert.deepEqual(found("jürgen.müller+x@münchen.de"),[["mail","jürgen.müller+x@münchen.de"]]);
  for(const none of ["127.0.0.1","::1","0.0.0.0","at 14:02:33","10.0.26300.1742","1.2.3.4.5","999.1.1.1","user@host","std::vector","a::b","12:30"])assert.deepEqual(found(none),[],none);
});

test("SETTINGS-PRIVATE-01 a: what others should not read is found by its kind, and nothing else",()=>{
  const found=(text,given)=>privateIn(text,given).map(({start,end,kind})=>[kind,text.slice(start,end)]);
  assert.deepEqual(found("Write to ada@example.com or 10.0.0.5, it costs $12.40 (v1.2.3.4 runs)"),[["mail","ada@example.com"],["network","10.0.0.5"],["money","$12.40"]]);
  assert.deepEqual(found("From 1.200,50 € and US$3 to £1.2M, USD 40, 15 EUR, ₹ 5,00,000 and -$2."),[["money","1.200,50 €"],["money","US$3"],["money","£1.2M"],["money","USD 40"],["money","15 EUR"],["money","₹ 5,00,000"],["money","$2"]]);
  const key="sk-ant-api03-"+"abcdefghij0123456789".repeat(3);
  assert.deepEqual(found(`export ANTHROPIC_KEY=${key} --token hunter2 password: s3cret Authorization: Bearer abc.def`),[["key",key],["key","hunter2"],["key","s3cret"],["key","abc.def"]]);
  assert.deepEqual(found("postgres://ada:pw@db.example.com/x"),[["key","ada:pw"]]);
  for(const [text,code] of [["awk '{print $1, $12}'",true],["12 files, 3.5 seconds, 100%",false],["Port 8080 in EURope, 5 USDollars",false],["a$b $x ${1}",true]])assert.deepEqual(found(text,{code}),[],text);
  assert.deepEqual(found("It costs $5"),[["money","$5"]]);
});
