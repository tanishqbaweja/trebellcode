// The part of a command that matters, for the line of its step (docs/ui-spec/03-conversation.md CONV-STEP-01). What a harness runs is often
// wrapped: a shell by its whole path with flags, then a change of folder, variables to set, and only then what the agent wanted. The step
// names that last part. The whole line stays with the step, for when it is opened.

const POSIX="sh bash zsh dash ksh fish",POWERSHELL="powershell pwsh";
const SHELLS=new Map([...POSIX.split(" ").map(name=>[name,"posix"]),...POWERSHELL.split(" ").map(name=>[name,"powershell"]),["cmd","cmd"]]);
// Flags of a shell that take a value of their own.
const FLAG_VALUES={posix:new Set(["-o","+o","--rcfile","--init-file"]),powershell:new Set(["-executionpolicy","-ex","-ep","-version","-windowstyle","-w","-outputformat","-of","-inputformat","-if","-configurationname","-workingdirectory","-wd","-settingsfile"]),cmd:new Set()};
// What only prepares a command: another folder, variables, the shell's own settings, a comment.
const PREPARES=/^(?:(?:cd|chdir|pushd|popd|sl|set-location|push-location|export|unset|set|setlocal|shopt|umask|source|\.|setx|chcp|true|:)(?=\s|$)|#|@?echo off$|\$env:\w+\s*=|\$(?:ErrorActionPreference|ProgressPreference|OutputEncoding)\s*=|\[Console\]::OutputEncoding\s*=)/i;
const ASSIGNS=/^(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s"']*)\s+)+(?=\S)/;
const LONGEST=300,DEPTH=4;

// The word at the start of a line and what follows it. A quoted word ends at its quote, unless that quote is escaped.
function firstWord(line){
  const text=line.trimStart(),quote=text[0];
  if(quote!=='"'&&quote!=="'"){const word=/^\S*/.exec(text)[0];return {word,rest:text.slice(word.length)}}
  for(let at=1;at<text.length;at++){
    if(quote==='"'&&(text[at]==="\\"&&/["\\]/.test(text[at+1]??"")||text[at]==="`")){at++;continue}
    if(text[at]===quote)return {word:text.slice(0,at+1),rest:text.slice(at+1)};
  }
  return {word:text,rest:""};
}
// One word as a POSIX shell reads it, its quoted and bare parts joined, or as it came when a quote never closes.
function posixWord(line){
  const text=line.trimStart();let quote="",word="",at=0;
  for(;at<text.length;at++){
    const sign=text[at];
    if(quote){
      if(sign===quote)quote="";
      else if(quote==='"'&&sign==="\\"&&/["\\$`]/.test(text[at+1]??""))word+=text[++at];
      else word+=sign;
    }else if(sign==='"'||sign==="'")quote=sign;
    else if(/\s/.test(sign))break;
    else if(sign==="\\"&&at+1<text.length)word+=text[++at];
    else word+=sign;
  }
  return quote?text:word;
}
// What PowerShell or cmd runs is the rest of its line, whose quotes go when they are around all of it.
function restOfLine(line,shell){
  const text=line.trim(),quote=text[0];if(quote!=='"'&&quote!=="'")return text;
  const {word,rest}=firstWord(text);if(rest.trim()||word.length<2||!word.endsWith(quote))return text;
  const inner=word.slice(1,-1);if(quote==="'")return shell==="powershell"?inner.replaceAll("''","'"):inner;
  return shell==="powershell"?inner.replace(/`(["$`])/g,"$1").replaceAll('\\"','"'):inner.replace(/\\(["\\])/g,"$1");
}
const programName=word=>word.replace(/^["']|["']$/g,"").split(/[\\/]/).pop().replace(/\.(?:exe|cmd|bat)$/i,"").toLowerCase();

// What a shell was given to run, or null when the line runs none.
function shellScript(line){
  const {word,rest}=firstWord(line.replace(/^&\s+/,"")),shell=SHELLS.get(programName(word));
  if(!shell)return null;
  let left=rest;
  for(;;){
    const next=firstWord(left),flag=next.word.toLowerCase();
    if(!flag||!/^[-+/]/.test(flag))return null;
    left=next.rest;
    if(shell==="posix"?/^-[a-z]*c[a-z]*$/.test(flag)&&!flag.startsWith("--"):shell==="cmd"?/^\/[ck]$/.test(flag):/^-(?:c|command)$/.test(flag)){
      // A POSIX shell runs one word. The others run everything that follows.
      return (shell==="posix"?posixWord(left):restOfLine(left,shell))||null;
    }
    if(FLAG_VALUES[shell].has(flag))left=firstWord(left).rest;
  }
}

// The first statement of a script and what comes after the mark that ends it (;, &&, ||, a new line), quotes and brackets respected.
function firstStatement(script){
  let quote="";let depth=0;
  for(let at=0;at<script.length;at++){
    const sign=script[at];
    if(quote){if(sign==="\\"&&quote==='"')at++;else if(sign===quote)quote="";continue}
    if(sign==='"'||sign==="'"){quote=sign;continue}
    if("([{".includes(sign)){depth++;continue}
    if(")]}".includes(sign)){depth=Math.max(0,depth-1);continue}
    if(depth)continue;
    if(sign==="\n"||sign===";")return {statement:script.slice(0,at),rest:script.slice(at+1)};
    if((sign==="&"||sign==="|")&&script[at+1]===sign)return {statement:script.slice(0,at),rest:script.slice(at+2)};
    // cmd.exe goes on with the next command after a single one.
    if(sign==="&"&&/\s/.test(script[at+1]??"")&&!/[>\d]$/.test(script.slice(0,at)))return {statement:script.slice(0,at),rest:script.slice(at+1)};
  }
  return {statement:script,rest:""};
}
function afterPreparation(script){
  let left=script.trim();
  for(;;){
    const {statement,rest}=firstStatement(left),said=statement.trim();
    if(said&&!PREPARES.test(said))break;
    if(!rest.trim())return null;
    left=rest.trim();
  }
  return left.replace(ASSIGNS,"").trim();
}

/** The command that matters in the line a harness ran, on one line, or the line itself when there is nothing around it to leave out. */
export function mainCommand(line){
  const whole=String(line??"").trim();let main=whole;
  for(let level=0;level<DEPTH;level++){
    const script=shellScript(main)??main,next=afterPreparation(script);
    // A command that only prepares, a lone cd, is what the agent ran.
    if(next===null){main=script.trim();break}
    if(next===main)break;
    main=next;
  }
  // A program by its whole path goes by its name.
  const {word,rest}=firstWord(main),path=word.replace(/^(["'])(.*)\1$/,"$2");
  if(/^(?:[A-Za-z]:[\\/]|\/)/.test(path)&&!/[\\/]$/.test(path))main=path.split(/[\\/]/).pop().replace(/\.exe$/i,"")+rest;
  const [first="",...more]=main.split(/\r?\n/).map(part=>part.trim()).filter(Boolean),shown=more.length?`${first} …`:first;
  return (shown.length>LONGEST?shown.slice(0,LONGEST-1)+"…":shown)||whole;
}

const text=value=>typeof value==="string"?value.trim():"";
const joined=value=>Array.isArray(value)?value.map(String).join(" ").trim():text(value);
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:null;
const inputOf=value=>{if(typeof value!=="string")return record(value);try{return record(JSON.parse(value))}catch{return null}};
// A word of an argument list as it would stand in a line.
const asWord=value=>/^[^\s"']+$/.test(value)?value:`"${value.replaceAll('"','\\"')}"`;
// Words that say no more than that a command ran: a harness's own for one ("Run run_command?"), or the name of the shell it ran in.
const NO_PURPOSE=/^(?:run(?: a)? command|run \w+_\w+\??|command|shell|terminal|execute)$/i;
const saysOnlyThatItRan=title=>NO_PURPOSE.test(title)||SHELLS.has(programName(title));

/**
 * What a command's step says (CONV-STEP-01): line, what really ran; main, the part of it that matters; purpose, the agent's own words for it
 * when it gave any (Claude Code's and OpenCode's description). Each only where it says more than the item does.
 */
export function stepCommand(item){
  const starts=item.type==="dynamicToolCall"&&item.namespace==="trebell_process"&&item.tool==="start",run=starts||item.type==="dynamicToolCall"&&item.namespace==="trebell_terminal"&&item.tool==="run";
  if(item.type!=="commandExecution"&&!run)return null;
  let line,given="",purpose="";
  if(run){
    // Native's own command is an argument list: a script given to a shell is one argument of it, whatever it holds, and so is a program whose
    // path holds a space. A command alone can be a whole line, but not one that ends as a program's file.
    const input=inputOf(item.arguments)??{},argv=Array.isArray(input.command)?input.command.map(String):[text(input.command),...(Array.isArray(input.args)?input.args.map(String):[])].filter(Boolean);
    line=argv.length>1||/^[A-Za-z]:[\\/].*\.(?:exe|cmd|bat|com)$/i.test(argv[0]??"")?argv.map(asWord).join(" "):argv[0]??"";
  }else{
    const input=inputOf(item.rawInput),title=joined(item.command);
    line=text(typeof item.rawInput==="string"&&!input?item.rawInput:"")||joined(input?.command)||joined(input?.cmd)||joined(input?.CommandLine)||title;
    given=title;
    // A title that repeats the command or a part of it, as Cursor's and Grok Build's do, says nothing of what it is for.
    const bare=title.replaceAll("`","");
    purpose=text(input?.description)||(saysOnlyThatItRan(title)||bare.includes(line)||line.includes(bare)?"":title);
    if(purpose===line||purpose.includes("\n"))purpose="";
  }
  if(!line)return null;
  const main=mainCommand(line);
  // The window reads the line of a run from its arguments. Of a command started in the background it knows no more than this.
  return {...(line!==given&&!run?{line}:{}),...(main!==line||starts?{main}:{}),...(purpose?{purpose}:{})};
}
