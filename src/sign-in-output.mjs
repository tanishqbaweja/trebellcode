import { redactSecretText } from "./secret-redactor.mjs";

// What a program prints in a terminal while somebody signs in with it, read for a window that shows no terminal: the page to open, a code to
// type on that page, and whether it waits for a code from there (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01). The sign-ins of the harnesses
// and those of the code hosts (18-connections.md CONNECT-HOSTS-01) read it here. Nothing in this file logs or keeps any of it.

/** How much of its output is read. A sign-in prints a few lines, and one that draws a waiting mark over and over prints much more. */
const MOST=64*1024;

// Text without what steers a terminal. The cursor put on another line ends a line, blanks may come as a step to the right, and a link has its
// address behind its words, where no line's end cuts it: that address stands before them.
const STEERS=/\x1B\]8;[^;\x07\x1B]*;([^\x07\x1B]*)(?:\x07|\x1B\\)|\x1B[\]PX^_][^\x07\x1B]*(?:\x07|\x1B\\)?|\x1B\[([0-?]*)[ -/]*([@-~])|\x1B[ -/]*[0-~]/g;
/** What was printed, as lines of text. */
export function printedText(output){
  return String(output??"").slice(-MOST)
    .replace(STEERS,(_whole,link,count,final)=>link?` ${link} `:final==="C"?" ".repeat(Math.min(200,Number(count)||1)):final&&"ABEFGHdf".includes(final)?"\n":"")
    .replace(/\r\n?/g,"\n").replace(/[^\n\t\P{Cc}]/gu,"");
}
const linesOf=text=>text.split("\n").map(line=>line.replace(/[\u2500-\u259f]/g," ").trim()).filter(Boolean);

const ADDRESS=/https?:\/\/[^\s<>"'`\u2500-\u259f]+/gi;
// A sentence's end is no part of the address it ends with, nor a bracket that was opened before it.
function wholeAddress(found){
  let address=found.replace(/[.,;:!?…]+$/,"");
  for(const [open,close] of ["()","[]","{}"])while(address.endsWith(close)&&address.split(close).length>address.split(open).length)address=address.slice(0,-1);
  return address;
}
const HERE=new Set(["localhost","127.0.0.1","[::1]"]),SIGN_IN=/auth|log-?in|sign-?in|sso|device|activate|verif/i;
// The page to open: the first that reads like a sign-in's, since a program may name its terms or its help before it, else the first of all. An
// address on this computer is where the browser comes back to.
function pageIn(text){
  const pages=(text.match(ADDRESS)??[]).map(wholeAddress).filter(address=>{try{return !HERE.has(new URL(address).hostname)}catch{return false}});
  return pages.find(address=>SIGN_IN.test(address))??pages[0]??null;
}

// A code to type: capitals and digits in groups, or six and more of them right behind the word or alone on a line of their own.
const GROUPS=/(?<![\w-])[A-Z0-9]{3,8}(?:-[A-Z0-9]{3,8}){1,3}(?![\w-])/,BEHIND=/^\W{0,6}(?:is\W{1,4})?([A-Z0-9]{6,12})(?![\w-])/,ALONE=/^\W*([A-Z0-9]{6,12})\W*$/;
const taken=code=>code&&!/^X[X-]*$/.test(code)?code:null;
function codeIn(lines){
  for(const [at,line] of lines.entries()){
    const word=/\bcode\b/i.exec(line);if(!word)continue;
    const rest=line.slice(word.index+word[0].length),after=lines.slice(at+1,at+3);
    const code=taken(GROUPS.exec(rest)?.[0])??taken(BEHIND.exec(rest)?.[1])??after.map(next=>taken(GROUPS.exec(next)?.[0])??taken(ALONE.exec(next)?.[1])).find(Boolean);
    if(code)return code;
  }
  return null;
}

// The question for a code stands among the last lines, and ends as a question does or begins with its mark. One to press Enter is the very last.
const ASKS_CODE=/\b(?:paste|enter|type|input)\b.*\bcode\b|\bcode\b.*\bhere\b/i,ASKED=/[:>?\u203a\u276f]$|^\?/,GOES_ON=/\bpress (?:the )?(?:enter|return|any key)\b(?!.*\b(?:exit|quit|cancel|close)\b)/i;
const isQuestion=line=>ASKS_CODE.test(line)&&ASKED.test(line);

/** What a program asks for by what it has printed: open, the page; show, a code to type there; paste, whether it takes a code from there; enter, whether it goes on once Enter is pressed. */
export function signInAsks(output){
  const text=printedText(output),lines=linesOf(text.replace(ADDRESS," ")),show=codeIn(lines);
  return {open:pageIn(text),show,paste:show===null&&lines.slice(-4).some(isQuestion),enter:GOES_ON.test(lines.at(-1)??"")};
}

const WENT_WRONG=/\b(?:error|fail(?:ed|ure)?|denied|refused|invalid|expired|unable|cannot|can't|could not|couldn't|not)\b/i;
/** What a program said at its end, as the person may read it: one line, with no page, no code and no secret in it. without: what else to leave out. */
export function signInSaid(output,without=[]){
  const hidden=[signInAsks(output).show,...without].filter(Boolean).map(String);
  const lines=linesOf(printedText(output).replace(ADDRESS," ")).filter(line=>!isQuestion(line)&&!/^at \S+ ?\(|^at (?:file|node):/.test(line))
    .map(line=>hidden.reduce((kept,word)=>kept.replaceAll(word," "),line).replace(/\s{2,}/g," ").trim()).filter(line=>/\p{L}{2}/u.test(line));
  const line=lines.findLast(each=>WENT_WRONG.test(each))??lines.at(-1);
  return line?redactSecretText(line).slice(0,500):null;
}
