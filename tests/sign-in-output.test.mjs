import test from "node:test";
import assert from "node:assert/strict";
import { printedText, signInAsks, signInSaid } from "../src/sign-in-output.mjs";

// What the sign-ins of the harnesses and of the code hosts print, as their makers document or show it, with made-up addresses and codes.
const none={open:null,show:null,paste:false,enter:false};
const asks=(output,expected)=>assert.deepEqual(signInAsks(output),{...none,...expected});

test("HARNESS-SIGNIN-01: a page and a question for the code it shows are read, with the terminal's steering gone and no line's end inside the address",()=>{
  const page="https://claude.example/oauth/authorize?code=true&client_id=9d1c&redirect_uri=https%3A%2F%2Fclaude.example%2Fcallback&state=abc_DEF-1";
  asks("\x1b[?25l\x1b[2J\x1b[m\x1b[H\x1b]0;claude\x07Opening browser to sign in…\r\nIf the browser didn't open, visit: "+page+"\r\n\r\nPaste code here if prompted > \x1b[?25h",{open:page,paste:true});
  // A cursor that is put on a line of its own ends the line before it, and a step to the right is blanks.
  asks(`\x1b[1;1HVisit\x1b[3C${page}\x1b[3;1HPaste code here if prompted >`,{open:page,paste:true});
  // A link has its whole address behind words that a narrow screen cuts.
  asks(`Open \x1b]8;;${page}\x1b\\https://claude.example/oauth/auth\r\norize?code=tr…\x1b]8;;\x1b\\\r\n`,{open:page});
  asks("Go to (https://cursor.example/login?x=(1)).",{open:"https://cursor.example/login?x=(1)"});
  assert.equal(printedText("a\x1b[31mb\x1b[0m\x07c\r\nd"),"abc\nd");
});

test("HARNESS-SIGNIN-01, CONNECT-HOSTS-01: a code to type is read where it stands behind the word, on a line of its own or in a box, and no other word is taken for one",()=>{
  asks("! First copy your one-time code: WDJB-MJHT\nPress Enter to open https://github.example/login/device in your browser... ",{open:"https://github.example/login/device",show:"WDJB-MJHT",enter:true});
  asks("To sign in, use a web browser to open the page https://microsoft.example/devicelogin and enter the code HRT4XQ9KE to authenticate.",{open:"https://microsoft.example/devicelogin",show:"HRT4XQ9KE"});
  asks("Visit https://auth.meta.example/device\r\n\r\nYour code is:\r\n\r\n  │  K7PQ2M  │\r\n\r\nWaiting for you…",{open:"https://auth.meta.example/device",show:"K7PQ2M"});
  asks("Enter this code in your BROWSER to go on. DEVICE LOGIN",{});
  asks("Paste the code (XXXX-XXXX) here:",{paste:true});
  // The page's own address may hold the code: it is read from the words alone.
  asks("Open https://accounts.example/device?user_code=ABCD-EFGH",{open:"https://accounts.example/device?user_code=ABCD-EFGH"});
});

test("HARNESS-SIGNIN-01: the page is the sign-in's, not an address on this computer nor a page of terms named before it, and a question counts while it is the last thing said",()=>{
  asks("By signing in you agree to https://x.example/legal/terms.\nStarting a server on http://localhost:1455.\nOpen https://auth.x.example/oauth2/authorize?a=1",{open:"https://auth.x.example/oauth2/authorize?a=1"});
  asks("See https://docs.example/start",{open:"https://docs.example/start"});
  asks("Waiting on http://127.0.0.1:8976/callback",{});
  asks("? Paste your authentication code\n",{paste:true});
  asks("Paste code here if prompted >\none\ntwo\nthree\nfour",{});
  asks("A verification code was sent to your phone.",{});
  asks("Press any key to exit",{});
});

test("HARNESS-SIGNIN-01 g: what a program says at its end has no page, no code, no answer and no token in it, and the line that says what went wrong is the one",()=>{
  assert.equal(signInSaid("If the browser didn't open, visit: https://claude.example/oauth/authorize?state=s3cret\nPaste code here if prompted > my-code#s3cret\nLogin failed: Request failed with status code 400\n",["my-code#s3cret"]),"Login failed: Request failed with status code 400");
  assert.equal(signInSaid("Your code is WDJB-MJHT\nError: the code WDJB-MJHT expired\n    at Object.<anonymous> (file:///x.mjs:1:1)\nSee https://help.example/device?c=1"),"Error: the code expired");
  assert.equal(signInSaid("Signed in.\nDone"),"Done");
  assert.doesNotMatch(signInSaid("Error: token sk-ant-oat01-"+"a".repeat(40)+" was refused"),/a{20}/);
  assert.equal(signInSaid("\x1b[2K\n  \n"),null);
});
