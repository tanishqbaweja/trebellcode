// What Auto lets a command do without asking (docs/ui-spec/05-requests.md REQUEST-LEVEL-02). A harness with a reviewer of its own decides
// that by itself; for the others Trebell does, here. A routine command reads the project, checks it, builds it or runs its own code, or
// makes a change in it that is easy to take back. Everything else asks: what reaches another computer, installs, deletes, changes this
// computer or opens a file that can hold keys, and also whatever this reader does not know or cannot follow. So the lists below name what
// passes, never what must not: a command nobody thought of asks. What the project's own scripts do is not looked at, only their names.
//
// The answer is null for a routine command, else why it asks, in the person's words: a whole sentence about "it", for the approval card.
import { posix, win32 } from "node:path";

const ASK=Object.freeze({
  unknown:"Trebell cannot tell what it does.",
  shape:"It is written in a way Trebell cannot follow.",
  hidden:"It holds characters that a screen does not show.",
  inline:"It runs code that is written in the command itself.",
  outside:"It works outside the project folder.",
  secret:"It opens a file that can hold passwords or keys.",
  environment:"It shows the environment, which can hold passwords or keys.",
  push:"It sends commits to another computer.",
  history:"It can change or throw away work in Git.",
  gitFolder:"It works in Git's own folder.",
  gitSettings:"It changes how Git works here.",
  deletes:"It deletes files.",
  installs:"It downloads or installs software.",
  publishes:"Its name says that it publishes, sends or deletes something.",
  internet:"It reaches the internet.",
  sends:"It sends something to a server.",
  computer:"It reaches another computer.",
  admin:"It asks for administrator rights.",
  system:"It changes this computer.",
  stops:"It ends running programs.",
});
export const ROUTINE_COMMAND_ASKS=ASK;
const first=(items,find)=>{for(const item of items){const why=find(item);if(why)return why}return null};

// ---- Reading a command line
// A line becomes its simple commands: the words of each with the quotes taken off as a shell takes them off, the files it is redirected to
// or from, and the mark that follows it. null for what goes beyond that: a command inside a command, a loop, a group, a text fed in.
//
// Which shell reads the line is not known here, and shells differ in what a quote and a backslash mean. The plain reading is a Unix
// shell's that leaves a Windows path as it is. A line that another shell would take apart differently is read that way too, and asks when
// any reading does (readingsOf): "unix" drops every backslash, for "powershell" and "cmd" it is a character like any other, and "cmd"
// knows no single quotes and no comments, and takes a caret out.
const MARKS=["&&","||","|&",";","|","&","\n"];
const ESCAPED=/[\s'"`$&|;<>()*?#~!{}[\]\\]/;
const OPENS_VARIABLE=/^\$[\w?@*#$!{-]/,OPENS_WINDOWS_VARIABLE=/^%(?!x[\da-f]{2}%)[a-z_][\w()]{2,}(?::[^%\n]*)?%/i;
function readLine(line,{reading="plain",windows=false}={}){
  const text=String(line).replace(/\r\n/g,"\n"),commands=[],cmd=reading==="cmd",escapes=!cmd&&reading!=="powershell";
  let words=[],files=[],word=null,redirected=false,at=0;
  const opensVariable=()=>text[at]==="$"&&!cmd&&OPENS_VARIABLE.test(text.slice(at,at+2))||text[at]==="%"&&windows&&OPENS_WINDOWS_VARIABLE.test(text.slice(at,at+200));
  // expands: a shell puts something else in its place, which is not known here.
  const add=(value,{expands=false,quoted=false,caret=false}={})=>{word??={text:"",expands:false,quoted:false,caret:false};word.text+=value;word.expands||=expands;word.quoted||=quoted;word.caret||=caret};
  const endWord=()=>{
    if(!word)return;
    // cmd takes a caret out: ..^\x is ..\x there. Git's HEAD^ has nothing behind it.
    if(windows&&word.caret&&(/[\\/]/.test(word.text)||/\^[a-z]/i.test(word.text)))word.expands=true;
    (redirected?files:words).push(word);redirected=false;word=null;
  };
  const endCommand=mark=>{endWord();if(words.length||files.length)commands.push({words,files,mark});words=[];files=[]};
  while(at<text.length){
    const char=text[at],next=text[at+1];
    if(!cmd&&(char==="`"||"(){}".includes(char)||char==="$"&&next&&"('\"".includes(next)))return null;
    if(char==="'"&&!cmd){
      const end=text.indexOf("'",at+1);if(end<0)return null;
      add(text.slice(at+1,end),{quoted:true});at=end+1;continue;
    }
    if(char==='"'){
      add("",{quoted:true});
      for(at+=1;at<text.length&&text[at]!=='"';at+=1){
        if(!cmd&&(text[at]==="`"||text.startsWith("$(",at)||escapes&&text.startsWith("\\\n",at)))return null;
        if(escapes&&text[at]==="\\"&&text[at+1]&&'"\\$`'.includes(text[at+1])){at+=1;add(text[at]);continue}
        add(text[at],{expands:opensVariable()});
      }
      if(at>=text.length&&!cmd)return null;
      at+=1;continue;
    }
    if(char==="\\"&&escapes){
      if(next==="\n"){at+=2;continue}
      if(next!==undefined&&ESCAPED.test(next)){add(next);at+=2;continue}
      if(reading==="plain")add(char);
      at+=1;continue;
    }
    if(char==="^"&&cmd){if(next!==undefined&&next!=="\n")add(next);at+=2;continue}
    if(char===" "||char==="\t"){endWord();at+=1;continue}
    // A comment that has its line to itself. Behind a command its words are read as that command's, as cmd takes them.
    if(char==="#"&&!cmd&&!word&&!words.length&&!files.length){const end=text.indexOf("\n",at);at=end<0?text.length:end;continue}
    if(char==="<"||char===">"||char==="&"&&next===">"){
      if(text.startsWith("<<",at)||!cmd&&/^[<>]\(/.test(text.slice(at,at+2)))return null;
      // A number right in front says which stream goes there.
      if(word&&!word.quoted&&/^\d+$/.test(word.text))word=null;
      endWord();if(redirected)return null;
      at+=char==="&"?2:1;
      if(text[at]===">"||text[at]==="|")at+=1;
      const stream=/^&(?:\d+|-)/.exec(text.slice(at,at+8));
      if(stream)at+=stream[0].length;else redirected=true;
      continue;
    }
    const mark=MARKS.find(item=>text.startsWith(item,at));
    if(mark){
      endWord();if(redirected||text.startsWith(";;",at))return null;
      endCommand(mark);at+=mark.length;continue;
    }
    add(char,{expands:opensVariable(),caret:char==="^"});at+=1;
  }
  endWord();if(redirected)return null;
  endCommand("");
  return commands;
}
// The other ways a line can be read, for the characters in it that shells disagree about.
const BARE_BACKSLASH=/\\[^\s'"`$&|;<>()*?#~!{}[\]\\]/,WINDOWS_BACKSLASH=/\\[\s'"`$&|;<>()*?#~!{}[\]\\]/;
function readingsOf(line,windows){
  const readings=["plain"];
  if(BARE_BACKSLASH.test(line))readings.push("unix");
  if(windows&&WINDOWS_BACKSLASH.test(line))readings.push("powershell");
  if(windows&&/['#\\^]/.test(line)&&/[&|<>]/.test(line))readings.push("cmd");
  return readings;
}

// ---- What a word names
// Characters that a screen does not draw, or that change how the rest of the line reads: a command that holds one always asks.
// eslint-disable-next-line no-control-regex
const HIDDEN=/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\uffff]|[\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/u;
const OTHER_BLANKS=/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/;
const holdsHidden=value=>{const text=value.replace(/\r\n/g,"\n");return HIDDEN.test(text)||OTHER_BLANKS.test(text)};

const SECRET_FILE=/^(?:\.env(?:\..+)?|\.envrc|id_(?:rsa|dsa|ecdsa|ed25519)(?:\..*)?|.*\.(?:pem|key|p12|pfx|jks|keystore|kdbx|ppk|asc|gpg)|\.npmrc|\.pypirc|[._]netrc|\.git-credentials|\.pgpass|\.htpasswd|credentials(?:\..*)?|secrets?(?:\..*)?|auth\.json|.*service[-_]?account.*\.json|tokens?(?:\.(?:json|txt|ya?ml))?)$/i;
const SECRET_FOLDER=/^(?:\.ssh|\.aws|\.gnupg|\.kube|\.docker|\.azure|gcloud|\.password-store)$/i;
const PLAIN_ENV=/^\.env\.(?:example|sample|template|dist|defaults?)$/i;
const partsOf=path=>String(path).split(/[\\/]+/).filter(Boolean);
export function namesSecret(path){
  const parts=partsOf(path);
  // Windows opens .env for ".env." and ".env::$DATA" too.
  const last=(parts.at(-1)||"").replace(/(.):.*$/s,"$1").replace(/[. ]+$/,"");
  return parts.some(part=>SECRET_FOLDER.test(part))||SECRET_FILE.test(last)&&!PLAIN_ENV.test(last)&&!/\.pub$/i.test(last);
}
const inGitFolder=path=>partsOf(path).some(part=>part.toLowerCase()===".git");

const URL_LIKE=/^[a-z][a-z0-9+.-]*:\/\//i;
const LOCAL_ADDRESS=/^(?:https?:\/\/)?(?:localhost|127(?:\.\d{1,3}){3}|\[::1\]|0\.0\.0\.0)(?::\d+)?(?:[/?#]|$)/i;
const NOWHERE=/^(?:\/dev\/(?:null|stdout|stderr|stdin)|nul|\$null)$/i;
// PowerShell opens these as if they were drives: the environment's variables, the registry, the certificates.
const ENVIRONMENT_DRIVE=/^(?:env|variable):/i,OTHER_DRIVE=/^(?:hklm|hkcu|hkcr|hku|hkcc|registry|cert|wsman|function|alias):|(?:filesystem|registry)::/i;
const DRIVE=/^[a-z]:/i;
const looksLikePath=text=>/[\\/]/.test(text)||text==="."||text===".."||text.startsWith("~")||DRIVE.test(text);
/** Whether a path stays in the project folder: false too when that cannot be told. place: {workspace,cwd,windows}. */
function insideProject(path,{workspace,cwd,windows}){
  const text=String(path);
  if(!text||text.startsWith("~"))return false;
  if(!workspace){
    // With no project folder to measure by, only a path that cannot leave the folder it starts in counts.
    if(posix.isAbsolute(text)||win32.isAbsolute(text)||DRIVE.test(text))return false;
    return !posix.normalize(posix.join(cwd||".",text.replace(/\\/g,"/"))).startsWith("..");
  }
  // Git Bash writes H:\work as /h/work.
  const asWindows=value=>value.replace(/^\/([a-z])(?:\/|$)/i,"$1:/"),api=windows?win32:posix,own=windows?asWindows(text):text.replace(/\\/g,"/");
  if(windows?/^[\\/]/.test(own):DRIVE.test(own))return false;
  const root=api.resolve(workspace),from=cwd?api.resolve(root,windows?asWindows(cwd):cwd):root,relative=api.relative(root,api.resolve(from,own));
  return relative!==".."&&!relative.startsWith(".."+api.sep)&&!api.isAbsolute(relative);
}

/** Why a word given to a routine program asks after all: it names a place, a file or an address that program should not get. */
const THIS_FOLDER=/^\$(?:PWD|\{PWD\})(?=[\\/]|$)/;
function askAboutWord(word,place,{local=false}={}){
  const text=word.expands?word.text.replace(THIS_FOLDER,"."):word.text;
  // An option with its value: the value is what names something.
  const option=/^--?[\w.-]+?[=:](.*)$/s.exec(text),named=option?option[1]:text;
  if(!named||NOWHERE.test(named))return null;
  if(!option&&text.startsWith("-"))return /[\\/]/.test(text)?ASK.shape:null;
  if(URL_LIKE.test(named))return local&&LOCAL_ADDRESS.test(named)?null:ASK.internet;
  if(ENVIRONMENT_DRIVE.test(named))return ASK.environment;
  if(OTHER_DRIVE.test(named))return ASK.outside;
  if(namesSecret(named))return ASK.secret;
  if(inGitFolder(named))return ASK.gitFolder;
  // .e* is .env as well.
  if(!word.quoted&&/(?:^|[\\/])\.[^\\/]*[*?[][^\\/]*$/.test(named))return ASK.shape;
  return looksLikePath(named)&&!insideProject(named,place)?ASK.outside:null;
}
const unknownVariable=word=>word.expands&&(!THIS_FOLDER.test(word.text)||/[$%^]/.test(word.text.replace(THIS_FOLDER,"")));

// ---- The programs Auto knows
// Whether an option is among the arguments, however it is written: --name, --name=value, the --nam that programs take for it, -n, or the n
// of -xnf.
const has=(args,...options)=>args.some(arg=>{
  const [,dashes,given]=/^(--?)([^=:]*)/.exec(arg)||[];
  if(!given)return false;
  return options.some(option=>{
    const name=option.replace(/^-+/,"");
    if(name.length===1)return dashes==="-"&&/^[a-z0-9]*/i.exec(given)[0].includes(name);
    return given===name||dashes==="--"&&option.startsWith("--")&&given.length>1&&name.startsWith(given);
  });
});
const positional=args=>args.filter(arg=>!arg.startsWith("-"));
const passes=()=>null;
const except=(...options)=>args=>has(args,...options)?ASK.unknown:null;
const ONLY_INFORMS=/^(?:--version|-v|-V|--help|-h|--info)$/;
// A program with commands of its own: those it knows, each with what of it asks. An option before the command that is not named here can
// take the next word for itself, and then another word is the command, so it asks. values: the options that do; that word goes with them.
const withCommands=(known,{otherwise=ASK.unknown,options=[],values=[]}={})=>(given,place)=>{
  const args=[...given],before=[];
  while(args.length&&args[0].startsWith("-")){
    const option=args.shift();
    if(values.includes(option)&&args.length)args.shift();
    else if(ONLY_INFORMS.test(option)||options.includes(option)||values.some(value=>option.startsWith(value+"=")))before.push(option);
    else return ASK.unknown;
  }
  if(!args.length)return before.some(option=>ONLY_INFORMS.test(option))?null:known[""]??otherwise;
  const [name,...rest]=args,own=Object.hasOwn(known,name)?known[name]:known["*"]?words=>known["*"](name,words,place):otherwise;
  return typeof own==="string"?own:own([...before,...rest],place);
};

// Names that say what a script, a target or a file of the project is for. The plainest ones count inside a longer word too.
const RISKY_WORD=/deploy|publish|releas|upload|destroy|rollback|(?:^|[^a-z])(?:push|send|ship|prod|production|staging|canary|live|promote|remote|cloud|infra|terraform|provision|teardown|apply|delete|del|rm|remove|erase|drop|truncate|flush|wipe|nuke|purge|reset|migrate|migrations?|seed|sync|backup|restore|bump|install|uninstall|postinstall|preinstall|login|logout|sign|token|tokens|secrets?|passwords?|mail|email|notify|announce|invite)(?:$|[^a-z])/i;
const riskyName=name=>RISKY_WORD.test(String(name).replace(/([a-z0-9])([A-Z])/g,"$1-$2"));
const TEST_FILE=/(?:^|[\\/])(?:tests?|specs?|__tests__|e2e)[\\/]|[._-](?:test|spec)\.\w+$/i;
// Every word such a script is given counts, an option's value too: "node tasks.mjs deploy", "nx run-many --target=deploy".
const askAboutNames=args=>first(args,arg=>{
  const option=/^--?[\w.-]+?[=:](.*)$/s.exec(arg),name=option?option[1]:arg.startsWith("-")?"":arg;
  return name&&!TEST_FILE.test(name)&&riskyName(name)?ASK.publishes:null;
});
const askAboutScript=([name,...args])=>name===undefined?null:!/^[\w:.@/\\+-]+$/.test(name)?ASK.shape:askAboutNames([name,...args]);
const named=args=>askAboutScript([...positional(args).slice(0,1),...args]);
// A file of the project that a language runs: the project's own code. inline: the options that bring code of their own.
const runsFiles=(inline,{options=[],values=[]}={})=>(args,place)=>{
  if(args.length&&args.every(arg=>ONLY_INFORMS.test(arg)))return null;
  if(has(args.slice(0,args.findIndex(arg=>!arg.startsWith("-"))>>>0),...inline))return ASK.inline;
  for(let at=0;at<args.length;at+=1){
    const arg=args[at],option=arg.split("=")[0];
    if(arg.startsWith("-")){
      if(values.includes(option)){if(option===arg)at+=1;continue}
      if(!options.includes(option))return ASK.unknown;
      continue;
    }
    return insideProject(arg,place)?askAboutScript(args.slice(at)):ASK.outside;
  }
  return args.includes("--test")?null:ASK.inline;
};

const git=withCommands({
  status:passes,log:except("--output","--ext-diff","--textconv"),diff:except("--output","--ext-diff","--textconv","--no-index"),show:except("--output","--ext-diff","--textconv"),
  blame:passes,shortlog:passes,describe:passes,"rev-parse":passes,"rev-list":passes,"ls-files":passes,"ls-tree":passes,"cat-file":except("--textconv","--filters"),
  "merge-base":passes,"name-rev":passes,"show-ref":passes,"for-each-ref":passes,"check-ignore":passes,"diff-tree":except("--output","--ext-diff"),"diff-index":except("--output","--ext-diff"),"count-objects":passes,version:passes,
  grep:except("-O","--open-files-in-pager","--no-index"),add:passes,mv:passes,
  commit:args=>has(args,"--amend","--no-verify","-n")?ASK.history:null,
  branch:args=>has(args,"-d","-D","--delete","-m","-M","--move","-c","-C","--copy","-f","--force","-u","--set-upstream-to","--unset-upstream","--edit-description")?ASK.history:null,
  tag:args=>!args.length||has(args,"-l","--list")&&!has(args,"-d","--delete","-f","--force")?null:ASK.history,
  switch:args=>has(args,"-c","--create")&&!has(args,"-C","--force-create","-f","--force","--discard-changes")?null:ASK.history,
  checkout:args=>has(args,"-b")&&!has(args,"-B","-f","--force")?null:ASK.history,
  stash:args=>["list","show"].includes(positional(args)[0])?null:ASK.history,
  worktree:args=>positional(args)[0]==="list"?null:ASK.history,
  reflog:args=>["show",undefined].includes(positional(args)[0])?null:ASK.history,
  submodule:args=>["status","summary"].includes(positional(args)[0])?null:ASK.installs,
  remote:args=>!args.length||/^(?:-v|--verbose)$/.test(args.join(" "))||["show","get-url"].includes(positional(args)[0])?null:ASK.gitSettings,
  config:args=>has(args,"--list","-l","--get-regexp")?ASK.secret:has(args,"--get","--get-all")?null:ASK.gitSettings,
  // From the remotes this repository already names, and no address of its own.
  fetch:args=>args.every(arg=>/^(?:--all|--prune|-p|--tags|-t|--quiet|-q|--verbose|-v|--dry-run)$/.test(arg)||/^[\w.-]+$/.test(arg)&&!arg.startsWith("-"))?null:ASK.computer,
  push:ASK.push,"send-email":ASK.push,"send-pack":ASK.push,pull:ASK.computer,"ls-remote":ASK.computer,clone:ASK.installs,rm:ASK.deletes,clean:ASK.deletes,
  ...Object.fromEntries(["reset","restore","rebase","merge","cherry-pick","revert","am","apply","gc","prune","filter-branch","update-ref"].map(name=>[name,ASK.history])),
});
// Options before Git's command: a folder is read as any path is; anything else (-c sets a setting, which can run a program) asks.
const gitCommand=(given,place)=>{
  const args=[...given];
  while(args.length&&args[0].startsWith("-")&&!ONLY_INFORMS.test(args[0])){
    const option=args.shift();
    if(option==="-C"&&args.length){if(!insideProject(args.shift(),place))return ASK.outside}
    else if(option!=="--no-pager"&&option!=="--no-optional-locks")return ASK.gitSettings;
  }
  return git(args,place);
};

// Tools that JavaScript projects bring along: npx, pnpm and a script's own folder run them by these names. undefined for any other name.
const TASK_RUNNERS=new Set(["turbo","nx","lerna"]);
const JS_TOOLS=new Set(["tsc","eslint","prettier","jest","vitest","mocha","ava","tap","stylelint","biome","playwright","tsx","ts-node","vue-tsc","svelte-check","knip","depcheck","madge","size-limit","esbuild","rollup","webpack","vite","next","nuxt","astro","commitlint","markdownlint","cspell","oxlint",...TASK_RUNNERS]);
const typescript=runsFiles(["-e","--eval","-p","--print","-r","--require","--import","--loader"],{options:["--no-warnings","--transpile-only","-T","--esm","--test"],values:["--tsconfig"]});
const jsTool=(name,args,place)=>{
  if(!JS_TOOLS.has(name))return undefined;
  const [action]=positional(args);
  if(name==="tsx"||name==="ts-node")return typescript(args[0]==="watch"?args.slice(1):args,place);
  if(name==="playwright")return ["test","show-report"].includes(action)?null:ASK.installs;
  if(TASK_RUNNERS.has(name))return ["run","run-many","affected","test","build","lint","check","typecheck","dev","start","serve","list","ls","changed","show"].includes(action)?askAboutNames(args):ASK.unknown;
  return ["next","nuxt","astro","vite"].includes(name)&&!["build","dev","start","lint","preview","check","test","generate","typecheck","serve",undefined].includes(action)?ASK.unknown:null;
};
// npx and its like fetch a tool the project does not have, so only the known ones pass.
const runsTool=(given,place)=>{
  const args=given[0]==="--"?given.slice(1):given.filter((arg,at)=>!(at<2&&/^--(?:no|no-install)$/.test(arg)));
  if(!args.length||args[0].startsWith("-"))return ASK.installs;
  const said=jsTool(args[0],args.slice(1),place);
  return said===undefined?ASK.installs:said;
};
const all=(why,...names)=>Object.fromEntries(names.map(name=>[name,why]));
const PACKAGE_COMMANDS={
  ...all(passes,"test","t","tst","start","build","lint","typecheck","check","format","dev","ls","list","why","explain","bin","root","prefix"),
  ...all(ASK.installs,"install","i","ci","add","update","up","upgrade","uninstall","remove","rm","link","dedupe","create","init","rebuild","global","dlx","fetch","import"),
  ...all(ASK.publishes,"publish","unpublish","deprecate","dist-tag","login","logout","token","owner","access","deploy"),
  ...all(ASK.internet,"view","info","show","outdated","audit","search","ping"),
  run:named,"run-script":named,exec:runsTool,x:runsTool,
};
// Settings that make a package manager run another program.
const notItsSettings=manager=>(args,place)=>has(args.slice(0,args.indexOf("--")>>>0),"--script-shell","--shell","--node-options","--userconfig","--globalconfig","--git")?ASK.shape:manager(args,place);
const npm=notItsSettings(withCommands(PACKAGE_COMMANDS,{options:["--silent","-s","--workspaces","-ws","--if-present","--no-audit","--no-fund","--offline","--color","--no-color","-q","--quiet"],values:["--prefix","-C","-w","--workspace"]}));
// Yarn, pnpm and Bun install when they are told nothing, and run a script of the project by its bare name too: only one that says it checks
// or builds passes, since their own commands stand in the same place.
const OWN_SCRIPT=/^(?:tests?|build|lint|check|format|fmt|type-?check|types|dev|start|serve|preview|coverage|e2e|unit|integration|docs|watch|compile|bundle|storybook|verify|validate|codegen)(?:[:._-][\w:.-]+)?$/i;
const packages=options=>{
  const manager=notItsSettings(withCommands({...PACKAGE_COMMANDS,"":ASK.installs,workspace:(args,place)=>manager(args.slice(1),place),"*":(name,args,place)=>{
    const said=jsTool(name,args,place);
    if(said!==undefined)return said;
    return OWN_SCRIPT.test(name)||/^[^-].*\.[cm]?[jt]sx?$/i.test(name)&&insideProject(name,place)?askAboutScript([name,...args]):ASK.unknown;
  }},options));
  return manager;
};

const pythonFile=runsFiles(["-c"],{options:["-u","-B","-O","-OO","-s","-I","-q"],values:["-W","-X"]});
const python=(args,place)=>{
  if(args[0]!=="-m")return pythonFile(args,place);
  if(["pytest","unittest","mypy","ruff","black","flake8","pylint","isort","compileall","coverage","doctest","json.tool","tabnanny"].includes(args[1]))return PROGRAMS.get(args[1])?.(args.slice(2),place)??null;
  return ["pip","ensurepip","pipx","venv"].includes(args[1])?ASK.installs:ASK.unknown;
};
// A plugin can be anything; the one form that switches a plugin off cannot.
const pytest=args=>has(args,"--pdbcls","--pastebin")||args.some((arg,at)=>/^-[a-zA-Z]*p/.test(arg)&&!(arg==="-p"&&/^no:[\w.]+$/.test(args[at+1]??"")))?ASK.unknown:null;
const notWith=(options,program,why=ASK.shape)=>(args,place)=>has(args,...options)?why:program(args,place);
const cargo=notWith(["--config","-Z"],withCommands({
  ...all(passes,"build","b","check","c","test","t","clippy","fmt","doc","bench","tree","metadata","nextest"),run:named,r:named,
  ...all(ASK.installs,"install","add","update","fetch","uninstall"),...all(ASK.publishes,"publish","yank","login"),
}));
const go=notWith(["-toolexec","-exec","-vettool","-overlay"],withCommands({
  ...all(passes,"build","test","vet","fmt","list","version","doc"),env:args=>has(args,"-w","-u")?ASK.system:null,
  run:(args,place)=>{const [target,...rest]=positional(args);return !target?ASK.unknown:target.includes("@")?ASK.installs:insideProject(target,place)?askAboutScript([target,...rest]):ASK.outside},
  get:ASK.installs,install:ASK.installs,mod:args=>["why","graph","verify"].includes(positional(args)[0])?null:ASK.installs,
}));
// A property set for the build can name a program to run, so only the plain ones pass.
const dotnetCommands=withCommands({...all(passes,"build","test","format","list","clean"),run:named,...all(ASK.installs,"restore","add","tool","workload"),...all(ASK.publishes,"publish","nuget")});
const dotnet=(args,place)=>args.some(arg=>/^(?:-|--|\/)p(?:roperty)?(?:$|[:=])/i.test(arg)&&!/[:=](?:Configuration|Platform|TargetFramework|WarningLevel)=[\w.]+$/i.test(arg))?ASK.shape:dotnetCommands(args,place);
// What a build tool can be asked for. A variable set for it can name a program too.
const GOALS=/^(?:\d+|all|build|rebuild|assemble|compile\w*|classes|jar|package|test\w*|check|verify|validate|lint\w*|fmt|format|type-?check|types|coverage|docs?|help|tasks|projects|dependencies|clean|debug|bench|unit|integration|spec|spotless\w+|ktlint\w+|detekt|jacocoTestReport)$/i;
const builds=(refused,values=[])=>args=>{
  if(has(args,...refused))return ASK.shape;
  return first(args.filter((arg,at)=>!arg.startsWith("-")&&!values.includes(args[at-1])),goal=>{
    if(goal.includes("="))return PLAIN_VARIABLE.test(goal)?null:ASK.shape;
    return riskyName(goal)?ASK.publishes:GOALS.test(goal.replace(/^:?(?:[\w-]+:)*/,""))?null:ASK.unknown;
  });
};
const make=builds(["--eval","-E"],["-C","-f","--directory","--file","--makefile"]);
const gradle=builds(["-I","--init-script","-D","-P","--system-prop","--project-prop"],["--tests","-p","-b","-x"]);
const maven=args=>args.some(arg=>/^-D(?!(?:test|skipTests|skipITs|maven\.test\.skip)(?:=|$))/.test(arg))?ASK.shape:builds([],["-pl","-f"])(args);
const compiler=args=>args.some(arg=>/^(?:-fplugin|-wrapper|-specs|--specs|-B|-Xclang|-load|@)/.test(arg))?ASK.shape:null;
const cmake=args=>has(args,"-E","-P","--install","--open","-C")?ASK.unknown:null;
const container=withCommands(all(passes,"ps","images","logs","version","info","top","port"),{otherwise:ASK.system});
// GitHub's own program, for looking at this project there.
const GITHUB_READS={pr:["view","list","status","diff","checks"],issue:["view","list","status"],run:["view","list","watch"],release:["view","list"],workflow:["view","list"],label:["list"]};
const github=args=>{
  if(args.length&&args.every(arg=>ONLY_INFORMS.test(arg)))return null;
  const [area,action]=positional(args);
  return Object.hasOwn(GITHUB_READS,area)&&GITHUB_READS[area].includes(action)&&!has(args,"--web","-w","-R","--repo")?null:ASK.internet;
};
// An address on this computer is the project's own server, asked for a page. Writing the page to a file or sending something is more.
const web=(more,says)=>given=>{
  const value=at=>given[at]??"",harmless=at=>["-o","-O","--output"].includes(given[at])&&(NOWHERE.test(value(at+1))||value(at+1)==="-")||["-X","--request"].includes(given[at])&&/^(?:GET|HEAD|OPTIONS)$/i.test(value(at+1));
  const args=given.filter((arg,at)=>!harmless(at)&&!harmless(at-1)&&!says.includes(given[at-1])&&arg!=="-qO-"),targets=positional(args),isLocal=target=>LOCAL_ADDRESS.test(target);
  if(!targets.some(isLocal)||targets.some(target=>URL_LIKE.test(target)&&!isLocal(target)))return ASK.internet;
  return !targets.every(isLocal)||has(args,...more)||given.some((arg,at)=>says.includes(given[at-1])&&/^@|%output/.test(arg))?ASK.sends:null;
};
const curl=web(["-X","--request","-d","--data","--data-raw","--data-binary","--data-urlencode","--data-ascii","--json","-F","--form","--form-string","-T","--upload-file","-K","--config","-o","-O","--output","--output-dir","--remote-name","--remote-name-all","-x","--proxy","--preproxy","--unix-socket","--abstract-unix-socket","--connect-to","--resolve","-c","--cookie-jar","-b","--cookie","-D","--dump-header","--trace","--trace-ascii","--stderr","-u","--user","-n","--netrc","--netrc-file"],["-w","--write-out","-H","--header","-A","--user-agent","-m","--max-time","--connect-timeout","--retry","--retry-delay"]);
const wget=web(["-i","--input-file","-O","--output-document","-o","--output-file","--post-data","--post-file","--method","--body-data","--body-file","-r","--recursive","-m","--mirror","-e","--execute","--config","--use-askpass","--load-cookies","--save-cookies"],["--header","-U","--user-agent","-T","--timeout","-t","--tries"]);
const find=args=>has(args,"-delete")?ASK.deletes:has(args,"-exec","-execdir","-ok","-okdir","-fprint","-fprint0","-fprintf","-fls")?ASK.unknown:null;
// sed changes a project's file as an edit does. Its script may only print, delete or replace: its e, w and r run a program or open a file.
const SED_SCRIPT=/^(?:(?:\d+|\$|\/[^/\n]*\/)(?:,(?:\d+|\$|\/[^/\n]*\/))?)?(?:[pdq=]|s([/|#,])[^\n]*\1[^\n]*\1[gpI0-9]*)?$/;
const sed=args=>{
  if(args.some((arg,at)=>arg.startsWith("-")&&args[at-1]!=="-e"&&!/^(?:-[nErsuz]+|-n?i(?:\.\w+)?|-e|--quiet|--silent|--regexp-extended)$/.test(arg)))return ASK.unknown;
  const scripts=args.filter((_,at)=>args[at-1]==="-e"),program=scripts.length?scripts:positional(args).slice(0,1);
  return program.length&&program.every(text=>SED_SCRIPT.test(text))?null:ASK.unknown;
};
// awk that only prints: nothing piped, written, run or read from the environment.
const awk=args=>{
  if(args.some((arg,at)=>arg.startsWith("-")&&!/^-F./.test(arg)&&!["-F","-v"].includes(arg)&&!["-F","-v"].includes(args[at-1])))return ASK.unknown;
  const program=args.find((arg,at)=>!arg.startsWith("-")&&!["-F","-v"].includes(args[at-1]));
  return program===undefined||/[|<>@`]|system|getline|ENVIRON|close|fflush/.test(program)?ASK.inline:null;
};
const jq=args=>args.some(arg=>/\benv\b|\$ENV\b/.test(arg))?ASK.environment:has(args,"-f","--from-file","-L")?ASK.unknown:null;
const newItem=args=>args.some((arg,at)=>/^-(?:itemtype|type)$/i.test(args[at-1]??"")&&!/^(?:file|directory)$/i.test(arg))?ASK.system:null;
// Variables that change nothing but how a program reports, or which of its own settings it uses.
const PLAIN_VARIABLE=/^(?:CI|NODE_ENV|FORCE_COLOR|NO_COLOR|CLICOLOR(?:_FORCE)?|TERM|TZ|LANG|LC_ALL|DEBUG|LOG_LEVEL|RUST_BACKTRACE|RUST_LOG|PYTHONUNBUFFERED|PYTHONDONTWRITEBYTECODE|COVERAGE|VERBOSE|V|PORT)=[\w.,:*-]*$/;
const setsVariable=args=>args.some(arg=>arg.includes("="))?ASK.shape:ASK.environment;

// What each program Auto knows asks for: a sentence for one that always asks, else the function that decides. The words of one that passes
// are still read as paths, files and addresses.
const PROGRAMS=new Map(Object.entries({
  // Looking at the project.
  ...all(passes,"ls","dir","pwd","cat","type","head","tail","wc","uniq","cut","tr","nl","tac","rev","column","comm","diff","cmp","more","od","strings","seq","expr","stat","du","df","basename","dirname","realpath","readlink","echo","printf","true","false",":","exit","wait","clear","cls","test","[","sleep","which","where","whereis","whoami","uname","nproc","grep","egrep","fgrep","findstr","md5sum","sha1sum","sha256sum"),
  ...all(passes,"get-childitem","gci","get-content","gc","select-string","sls","get-location","gl","test-path","get-item","gi","get-command","gcm","select-object","select","sort-object","where-object","measure-object","measure","format-table","ft","format-list","fl","out-string","out-host","write-output","write-host","get-date","start-sleep","resolve-path","split-path","join-path"),
  tree:except("-o"),sort:except("-o","--output","--compress-program"),file:except("-C","--compile"),date:except("-s","--set"),rg:except("--pre","--hostname-bin","--search-zip","-z"),ag:except("--pager"),fd:except("-x","--exec","-X","--exec-batch"),fdfind:except("-x","--exec","-X","--exec-batch"),jq,find,sed,awk,gawk:awk,
  // Checking, building and running it.
  git:gitCommand,npm,npx:runsTool,bunx:runsTool,
  pnpm:packages({options:["-r","--recursive","-s","--silent","-w","--workspace-root","--if-present","--offline","--color","--no-color"],values:["--filter","-F","-C","--dir"]}),
  yarn:packages({options:["-s","--silent","--offline"],values:["--cwd"]}),bun:packages({options:["--silent","--bun","--if-present"],values:["--cwd","--filter","-F"]}),
  node:runsFiles(["-e","--eval","-p","--print","-r","--require","--import","--loader","--experimental-loader","-i","--interactive"],{options:["--test","--check","-c","--trace-warnings","--no-warnings","--enable-source-maps","--expose-gc","--watch"],values:["--test-reporter","--test-name-pattern","--test-concurrency","--test-timeout","--max-old-space-size"]}),
  deno:withCommands({test:except("-A","--allow-all","--allow-run"),...all(passes,"lint","fmt","check","info")}),
  python,python3:python,py:python,ruby:runsFiles(["-e","-r"],{options:["-w","-c"]}),php:runsFiles(["-r"],{options:["-l","-f"]}),perl:runsFiles(["-e","-E","-M","-m"],{options:["-w","-c"]}),
  pytest,mypy:except("--install-types"),coverage:named,...all(passes,"ruff","black","flake8","pylint","isort","pyright","rspec","rubocop","phpunit","phpstan","rustfmt","gofmt","golangci-lint","staticcheck","ctest","shellcheck","hadolint"),
  cargo,go,dotnet,mvn:maven,mvnw:maven,gradle,gradlew:gradle,javac:except("-processor","-processorpath","-J"),...all(compiler,"rustc","gcc","g++","cc","c++","clang","clang++"),cmake,...all(make,"make","gmake","ninja","rake","just","task"),tox:named,nox:named,
  swift:withCommands({...all(passes,"build","test"),run:named,package:ASK.installs}),flutter:withCommands({...all(passes,"test","analyze","build","doctor","run"),pub:ASK.installs}),dart:withCommands({...all(passes,"test","analyze","format","compile"),run:named,pub:ASK.installs}),mix:withCommands({...all(passes,"test","compile","format","credo"),"deps.get":ASK.installs}),
  terraform:withCommands(all(passes,"fmt","validate","version"),{otherwise:ASK.system}),docker:container,podman:container,gh:github,curl,wget,
  // Small changes in the project's own files.
  ...all(passes,"tee","mkdir","md","touch","cp","copy","copy-item","mv","move","move-item","ren","rename-item","set-content","add-content","out-file","tee-object"),"new-item":newItem,ni:newItem,
  set:args=>args.length&&args.every((arg,at)=>/^[-+][abefhkmnuxo]+$/.test(arg)||/^[-+]\w*o$/.test(args[at-1]??"")&&/^\w+$/.test(arg))?null:setsVariable(args),
  export:args=>args.length&&args.every(arg=>PLAIN_VARIABLE.test(arg))?null:setsVariable(args),
  // What always asks, each with why.
  ...all(ASK.deletes,"rm","rmdir","rd","del","erase","unlink","shred","truncate","remove-item","ri","clear-content"),
  ...all(ASK.environment,"env","printenv","get-variable"),
  ...all(ASK.admin,"sudo","doas","su","runas","pkexec","gsudo"),
  ...all(ASK.computer,"ssh","scp","sftp","rsync","ftp","telnet","nc","ncat","socat","ping","nslookup","dig","kubectl","helm","aws","az","gcloud"),
  ...all(ASK.internet,"invoke-webrequest","iwr","invoke-restmethod","irm"),
  ...all(ASK.installs,"pip","pip3","pipx","uv","uvx","poetry","pipenv","conda","gem","bundle","composer","brew","apt","apt-get","yum","dnf","pacman","apk","choco","winget","scoop","snap","install-module"),
  ...all(ASK.stops,"kill","killall","pkill","taskkill","stop-process"),
  ...all(ASK.system,"chmod","chown","icacls","attrib","takeown","reg","setx","sc","net","netsh","schtasks","crontab","systemctl","service","launchctl","mount","shutdown","reboot","ln","mklink","set-executionpolicy"),
  ...all(ASK.inline,"eval","source",".","exec","iex","invoke-expression","osascript"),xargs:ASK.shape,
}));
for(const tool of JS_TOOLS)if(!PROGRAMS.has(tool))PROGRAMS.set(tool,(args,place)=>jsTool(tool,args,place));
// Programs that run the command behind them, by the word that says so: that command is judged.
const RUNS_ANOTHER=new Map([["poetry","run"],["uv","run"],["pipenv","run"],["bundle","exec"]]);
const PREFIXES=new Set(["time","nohup","command","builtin","!"]);
const SHELLS=new Set(["bash","sh","zsh","dash","powershell","pwsh","cmd"]);
const SHELL_WORDS=new Set(["if","for","while","until","case","function","select","do","done","then","else","elif","fi","esac","foreach","switch","try","coproc","[["]);
const CHANGES_FOLDER=new Set(["cd","chdir","set-location","sl"]);
const ONLY_TEXT=new Set(["echo","printf","write-output","write-host"]);
// Programs on this computer's own program folders may be named by their whole path.
const SYSTEM_FOLDER=/^(?:\/usr\/(?:local\/)?s?bin|\/bin|\/opt\/homebrew\/bin|[a-z]:\/program files(?: \(x86\))?\/[^/]+(?:\/(?:bin|cmd|usr\/bin|\d+))?|[a-z]:\/windows\/system32(?:\/windowspowershell\/v1\.0)?)$/i;
const TOOLS_FOLDER=/(?:^|\/)node_modules\/\.bin$/;

/** The words of a command that can name a place: not a message, the words a search looks for, or a Windows program's /b. */
const SEARCHES=new Set(["grep","egrep","fgrep","rg","ag","findstr","sed","awk","gawk","jq"]),SLASH_OPTIONS=new Set(["dir","findstr","where","tree","type","more"]);
function placesIn(name,words,windows){
  const isOption=word=>word.text.startsWith("-");
  if(ONLY_TEXT.has(name))return [];
  if(name==="git")return words.filter((word,at)=>!/^(?:-[a-z]*m|--message)$/.test(words[at-1]?.text??"")&&!word.text.startsWith("--message="));
  if(name==="select-string"||name==="sls"){
    const named=words.findIndex((_,at)=>/^-patt/i.test(words[at-1]?.text??"")),pattern=named<0&&words.length&&!isOption(words[0])?0:named;
    return words.filter((_,at)=>at!==pattern);
  }
  const rest=windows&&SLASH_OPTIONS.has(name)?words.filter(word=>!/^\/(?:[a-z?]{1,8}(?::[^\\/:.]*)?|c:.*)$/is.test(word.text)):words;
  if(!SEARCHES.has(name)||has(words.map(word=>word.text),"-f","--file","--files","-e","--regexp"))return rest;
  const pattern=rest.findIndex((word,at)=>!isOption(word)&&!(at>0&&isOption(rest[at-1])&&/^\d+$/.test(word.text)));
  return rest.filter((_,at)=>at!==pattern);
}

function askAboutShell(name,rest,place,depth){
  const args=rest.map(word=>word.text),power=name==="powershell"||name==="pwsh";
  let at=0;
  if(name==="cmd"){
    while(/^\/[sdq]$/i.test(args[at]??""))at+=1;
    return /^\/c$/i.test(args[at]??"")&&args[at+1]?askAboutText(args.slice(at+1).join(" "),place,depth+1):ASK.unknown;
  }
  while((args[at]??"").startsWith("-")){
    const option=args[at];
    if(power?/^-(?:noprofile|nop|nologo|noninteractive)$/i.test(option):/^(?:-[leux]+|--noprofile|--norc|--login)$/.test(option))at+=1;
    else if(power?/^-(?:executionpolicy|ep)$/i.test(option):/^-[leux]*o$/.test(option))at+=2;
    else break;
  }
  const option=args[at]??"",code=power?/^-c(?:ommand)?$/i.test(option):/^-[leux]*c$/.test(option);
  if(option==="--version")return null;
  if(code||power&&option&&!option.startsWith("-")&&!/\.ps1$/i.test(option)){
    // PowerShell takes the rest of the line as the command; the others take one word, and more words are for that command's own use.
    const inner=code?args.slice(at+1):args.slice(at);
    return !inner.length||inner[0]==="-"||!power&&inner.length>1?ASK.shape:askAboutText(inner.join(" "),place,depth+1);
  }
  if(power&&/^-f(?:ile)?$/i.test(option))at+=1;
  const file=args[at];
  if(!file||file.startsWith("-"))return ASK.unknown;
  return !insideProject(file,place)?ASK.outside:askAboutScript(args.slice(at))??first(rest.slice(at),word=>askAboutWord(word,place));
}

/** A command's words without what only stands in front of it: "CI=1 time npm test". null when a variable set there can change what runs. */
function withoutPrefixes(given){
  let words=given;
  while(words.length&&!words[0].quoted&&/^[A-Za-z_]\w*=/.test(words[0].text)){
    if(words[0].expands||!PLAIN_VARIABLE.test(words[0].text))return null;
    words=words.slice(1);
  }
  while(words.length&&PREFIXES.has(words[0].text)&&!/^-/.test(words[1]?.text??""))words=words.slice(1);
  return words.length>2&&words[0].text==="timeout"&&/^\d+[smh]?$/.test(words[1].text)?words.slice(2):words;
}
/** The folder a command goes to, null when it goes nowhere, undefined when that cannot be told. */
function folderChange(name,args){
  if(!CHANGES_FOLDER.has(name))return null;
  const targets=args.filter(arg=>!/^(?:\/d|-path|-literalpath)$/i.test(arg));
  return targets.length===1&&!targets[0].startsWith("-")?targets[0]:undefined;
}

function askAboutCommand(command,place,depth){
  const words=withoutPrefixes(command.words);
  if(!words)return ASK.shape;
  const why=first(command.files,file=>unknownVariable(file)?ASK.shape:askAboutWord(file,place)??(NOWHERE.test(file.text)||insideProject(file.text.replace(THIS_FOLDER,"."),place)?null:ASK.outside));
  if(why||!words.length)return why;
  const [program,...rest]=words,args=rest.map(word=>word.text);
  if(program.expands||!program.text||/[*?]/.test(program.text)||program.text.includes("[")&&!/^\[{1,2}$/.test(program.text))return ASK.shape;
  const slashed=program.text.replace(/\\/g,"/"),split=slashed.lastIndexOf("/"),folder=split<0?null:slashed.slice(0,split)||"/";
  const file=slashed.slice(split+1),name=file.toLowerCase().replace(/\.(?:exe|cmd|bat|ps1)$/,""),system=folder===null||SYSTEM_FOLDER.test(folder);
  if(folder===null&&SHELL_WORDS.has(name))return ASK.shape;
  if(name==="command"&&/^-[vV]$/.test(args[0]??""))return null;
  const variable=rest.some(unknownVariable)?ASK.shape:null;
  const target=system?folderChange(name,args):null;
  if(target!==null)return target===undefined?ASK.shape:variable??(insideProject(target,place)&&!inGitFolder(target)?null:ASK.outside);
  if(system&&SHELLS.has(name))return depth>=2?ASK.shape:variable??askAboutShell(name,rest,place,depth);
  if(system&&args.length>1&&RUNS_ANOTHER.get(name)===args[0])return args[1].startsWith("-")||depth>=2?ASK.unknown:askAboutCommand({words:rest.slice(1),files:[]},place,depth+1);
  const places=()=>first(placesIn(name,rest,place.windows),word=>askAboutWord(word,place,{local:name==="curl"||name==="wget"}));
  const known=PROGRAMS.get(name);
  if(!system){
    // A program of the project's own folder: one its tools put there, or a script of the project.
    if(!insideProject(program.text,place)||inGitFolder(program.text))return ASK.outside;
    const own=TOOLS_FOLDER.test(folder)?jsTool(name,args,place):["gradlew","mvnw"].includes(name)?known(args,place):askAboutScript([file,...args]);
    return own===undefined?ASK.unknown:own??variable??places();
  }
  return known===undefined?ASK.unknown:typeof known==="string"?known:known(args,place)??variable??places();
}

function askAboutText(line,place,depth=0){
  const whys=readingsOf(line,place.windows).map(reading=>{
    const read=readLine(line,{reading,windows:place.windows}),certain=reading==="plain";
    if(!read)return ASK.shape;
    if(!read.length)return certain?ASK.unknown:null;
    // Where the next command can be running. A cd can fail, and then what follows runs where it was, unless only its success (&&) lets it.
    let here=[place],otherwise=[];
    for(const {words,files,mark} of read){
      // cmd groups with brackets, and a program's name holds none. A name nobody knows is, in the other readings, only the line read wrongly.
      const own=certain||!words.length?words:[{...words[0],text:words[0].text.replace(/^[(@]+/,"")},...words.slice(1)];
      const why=first(here,each=>askAboutCommand({words:own,files},each,depth));
      if(why&&(certain||why!==ASK.unknown))return why;
      const [program,...args]=(withoutPrefixes(own)??[]).map(word=>word.text),target=program===undefined?null:folderChange(program.toLowerCase(),args);
      if(target){
        const absolute=posix.isAbsolute(target)||win32.isAbsolute(target)||DRIVE.test(target),moved=here.map(each=>({...each,cwd:absolute||!each.cwd?target:`${each.cwd}/${target}`}));
        if(mark==="&&"){otherwise=[...otherwise,...here];here=moved}else here=[...here,...moved];
      }
      if(mark!=="&&"){here=[...here,...otherwise];otherwise=[]}
      here=[...new Map(here.map(each=>[each.cwd,each])).values()];
      if(here.length>16)return ASK.shape;
    }
    return null;
  }).filter(Boolean);
  // What it does says more than how it is written, and that more than that nobody knows it.
  return whys.find(why=>why!==ASK.unknown&&why!==ASK.shape)??whys.find(why=>why!==ASK.unknown)??whys[0]??null;
}

/**
 * Why Auto asks before this command, or null when it is routine. command: a shell line, or the program and its arguments as a list (no
 * shell reads those, so their characters mean nothing but themselves). workspace: the project folder; cwd: the folder it runs in.
 */
export function whyCommandAsks(command,{workspace=null,cwd=null}={}){
  const list=Array.isArray(command)?command.map(part=>String(part??"")):null,line=list?list.join(" "):String(command??"");
  if(!line.trim())return ASK.unknown;
  if(line.length>20_000)return ASK.shape;
  if(holdsHidden(line))return ASK.hidden;
  const root=workspace?String(workspace):null,place={workspace:root,cwd:cwd?String(cwd):null,windows:!root||DRIVE.test(root)};
  if(place.cwd&&!insideProject(place.cwd,{...place,cwd:null}))return ASK.outside;
  return list?askAboutCommand({words:list.map(text=>({text,expands:false,quoted:true})),files:[]},place,0):askAboutText(line,place);
}
