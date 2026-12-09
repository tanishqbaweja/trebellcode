// Lists every test of the classic UI's Playwright suite (ui/e2e) by parsing the spec files, without running them, and
// checks the carry-over ledger (docs/ui-spec/ledger.md), the list of the classic UI's behaviours the new UI has to carry
// over, against that list: every test must be cited by a ledger row, and every citation must name a test that exists.
//
//   node scripts/ui-ledger.mjs            counts per file and in total, and how each kind of declaration was counted
//   node scripts/ui-ledger.mjs --list     every test: file:line, its kind, its describe path and title
//   node scripts/ui-ledger.mjs --json     everything above as JSON
//   node scripts/ui-ledger.mjs --check    tests no ledger row cites and citations that name no test; exit code 1 if any
//   --dir <folder> and --ledger <file> read another suite or ledger (the unit test uses them on fixtures).
// Exit code 2 means the arguments, a spec file or the ledger could not be read.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

const root=fileURLToPath(new URL("..",import.meta.url));
// Playwright's default testMatch, which ui/playwright.config.mjs keeps: a file under testDir named *.spec.* or *.test.*.
export const SPEC_FILE=/\.(spec|test)\.[cm]?[jt]sx?$/;
// A callback given to one of these array methods runs for the list's items, so a test declared in it is parameterised.
const ITERATING=new Set(["forEach","map","flatMap","filter","some","every","find","reduce"]);
// forEach, map and flatMap run their callback once per item, and entries, keys and values give as many items as the
// list they are called on, so the list's length is what they count; the other methods above may stop early.
const LENGTH_KEEPING=new Set(["forEach","map","flatMap","entries","keys","values"]);
const MODIFIERS=new Set(["skip","fixme","fail","slow"]);
const DESCRIBE_FLAGS=new Set(["serial","parallel","only","skip","fixme"]);
const HOOKS=new Set(["beforeEach","afterEach","beforeAll","afterAll"]);
const isFunction=node=>Boolean(node)&&(node.type==="ArrowFunctionExpression"||node.type==="FunctionExpression");

function parserPlugins(file){
  if(/\.[cm]?tsx$/.test(file))return ["typescript","jsx"];
  if(/\.[cm]?ts$/.test(file))return ["typescript"];
  return ["jsx"];
}

// A title as written: literal text stays as it is and each computed part shows as ${its source}, so a title built in a
// loop reads as one template, for example "keeps the pick (${mode})".
function titleText(node,source){
  if(!node)return "";
  if(node.type==="StringLiteral")return node.value;
  if(node.type==="TemplateLiteral")return node.quasis.map((quasi,index)=>quasi.value.cooked+(index<node.expressions.length?"${"+source.slice(node.expressions[index].start,node.expressions[index].end)+"}":"")).join("");
  if(node.type==="BinaryExpression"&&node.operator==="+")return titleText(node.left,source)+titleText(node.right,source);
  return "${"+source.slice(node.start,node.end)+"}";
}

// The member chain of a call's callee, for example test.describe.serial(...) gives ["test","describe","serial"], or null
// when the callee does not start at a name bound to Playwright's test.
function testChain(callee,bindings){
  const chain=[];let node=callee;
  while(node&&(node.type==="MemberExpression"||node.type==="OptionalMemberExpression")&&!node.computed){chain.unshift(node.property.name);node=node.object}
  if(node?.type!=="Identifier")return null;
  if(bindings.tests.has(node.name))return ["test",...chain];
  if(bindings.namespaces.has(node.name)&&chain[0]==="test")return chain;
  return null;
}

function findBindings(ast){
  const tests=new Set(),namespaces=new Set();
  for(const node of ast.program.body){
    if(node.type!=="ImportDeclaration"||node.source.value!=="@playwright/test")continue;
    for(const spec of node.specifiers){
      if(spec.type==="ImportSpecifier"&&(spec.imported.name??spec.imported.value)==="test")tests.add(spec.local.name);
      else if(spec.type==="ImportNamespaceSpecifier"||spec.type==="ImportDefaultSpecifier")namespaces.add(spec.local.name);
    }
  }
  // A test made with test.extend(...) declares tests the same way, so its name counts as Playwright's test too.
  for(let grew=true;grew;){
    grew=false;
    for(const node of ast.program.body){
      const declaration=node.type==="ExportNamedDeclaration"?node.declaration:node;
      if(declaration?.type!=="VariableDeclaration")continue;
      for(const item of declaration.declarations){
        const init=item.init;
        if(item.id.type!=="Identifier"||tests.has(item.id.name)||init?.type!=="CallExpression")continue;
        const chain=testChain(init.callee,{tests,namespaces});
        if(chain?.length===2&&chain[1]==="extend"){tests.add(item.id.name);grew=true}
      }
    }
  }
  return {tests,namespaces};
}

function moduleConstants(ast){
  const constants=new Map();
  for(const node of ast.program.body){
    const declaration=node.type==="ExportNamedDeclaration"?node.declaration:node;
    if(declaration?.type!=="VariableDeclaration")continue;
    for(const item of declaration.declarations)if(item.id.type==="Identifier"&&item.init)constants.set(item.id.name,item.init);
  }
  return constants;
}

// How many items a loop's list has, when the file writes the list out: an array literal, a module-level constant that
// holds one, Object.keys/values/entries of an object literal, Array.from({length:n}), or a length-keeping call on such a
// list. Anything else (a list built at run time) gives null: the script then cannot say how many tests the loop makes.
function listLength(node,constants,seen=new Set()){
  if(!node)return null;
  if(node.type==="ArrayExpression"){
    let length=0;
    for(const element of node.elements){
      if(!element)return null;
      if(element.type==="SpreadElement"){const spread=listLength(element.argument,constants,seen);if(spread==null)return null;length+=spread}
      else length++;
    }
    return length;
  }
  if(node.type==="ObjectExpression")return node.properties.every(property=>property.type==="ObjectProperty")?node.properties.length:null;
  if(node.type==="StringLiteral")return [...node.value].length;
  if(node.type==="Identifier"){
    if(seen.has(node.name)||!constants.has(node.name))return null;
    return listLength(constants.get(node.name),constants,new Set([...seen,node.name]));
  }
  if(node.type==="CallExpression"&&node.callee.type==="MemberExpression"&&!node.callee.computed){
    const object=node.callee.object,method=node.callee.property.name;
    if(object.type==="Identifier"&&object.name==="Object"&&["keys","values","entries"].includes(method))return listLength(node.arguments[0],constants,seen);
    if(object.type==="Identifier"&&object.name==="Array"&&method==="from"){
      const source=node.arguments[0];
      if(source?.type==="ObjectExpression"){
        const length=source.properties.find(property=>property.type==="ObjectProperty"&&!property.computed&&(property.key.name??property.key.value)==="length");
        return length?.value.type==="NumericLiteral"?length.value.value:null;
      }
      return listLength(source,constants,seen);
    }
    if(LENGTH_KEEPING.has(method))return listLength(object,constants,seen);
  }
  return null;
}

// Passes of a counted for loop whose bounds are written as numbers, for example for(let i=0;i<3;i++).
function countedLoop(node){
  const init=node.init?.type==="VariableDeclaration"?node.init.declarations[0]:null,test=node.test,update=node.update;
  if(!init||init.id.type!=="Identifier"||init.init?.type!=="NumericLiteral"||test?.type!=="BinaryExpression")return null;
  if(test.left.type!=="Identifier"||test.left.name!==init.id.name||test.right.type!=="NumericLiteral")return null;
  const step=update?.type==="UpdateExpression"&&update.argument.name===init.id.name?(update.operator==="++"?1:-1)
    :update?.type==="AssignmentExpression"&&update.left.name===init.id.name&&update.right.type==="NumericLiteral"?(update.operator==="+="?update.right.value:update.operator==="-="?-update.right.value:0):0;
  if(!step)return null;
  const from=init.init.value,to=test.right.value,passes=test.operator==="<"&&step>0?Math.ceil((to-from)/step)
    :test.operator==="<="&&step>0?Math.floor((to-from)/step)+1:test.operator===">"&&step<0?Math.ceil((from-to)/-step)
    :test.operator===">="&&step<0?Math.floor((from-to)/-step)+1:null;
  return passes==null?null:Math.max(0,passes);
}

const SKIPPED_KEYS=new Set(["loc","start","end","extra","leadingComments","trailingComments","innerComments","range"]);
function children(node){
  const list=[];
  for(const key of Object.keys(node)){
    if(SKIPPED_KEYS.has(key))continue;
    const value=node[key];
    if(Array.isArray(value)){for(const item of value)if(item&&typeof item.type==="string")list.push(item)}
    else if(value&&typeof value.type==="string")list.push(value);
  }
  return list;
}

// Parses one spec file's source and returns its tests, the conditions that skip or mark them, its describe groups and
// the facts the counts need. Nothing in the file runs.
export function specTests(source,file){
  const ast=parse(source,{sourceType:"module",plugins:parserPlugins(file),errorRecovery:false});
  const bindings=findBindings(ast),constants=moduleConstants(ast);
  const tests=[],groups=[],conditions=[],calls=new Map();
  const fileScope={kind:"file",conditions:[]};
  const lineOf=node=>node.loc.start.line;

  function condition(chain,node,context){
    const args=node.arguments,always=!args.length,callback=isFunction(args[0]);
    const item={kind:chain[1],line:lineOf(node),scope:context.test?"test":context.hook?"hook":context.group?"describe":"file",
      when:always?"always":callback?"fixture callback":source.slice(args[0].start,args[0].end),reason:args[1]?titleText(args[1],source):""};
    conditions.push(item);
    (context.test?.conditions||context.group?.conditions||fileScope.conditions).push(item);
  }

  function declare(chain,node,context){
    const args=node.arguments,body=args.find(isFunction);
    const kind=chain.length===1?"test":chain.slice(1).join(".");
    const test={file,line:lineOf(node),describe:context.describe.filter(group=>group.title!=="").map(group=>group.title),title:titleText(args[0],source),kind,
      skipped:/skip|fixme/.test(kind)?kind.replace(".only",""):context.skipped||null,
      loops:context.loops.map(loop=>({line:loop.line,kind:loop.kind,passes:loop.passes})),conditional:context.conditional.length>0,
      helper:context.helper?.name||null,helperAnonymous:Boolean(context.helper?.anonymous),groups:context.describe,conditions:[]};
    tests.push(test);
    if(body)visit(body.body,{...context,test});
  }

  function describe(chain,node,context){
    const args=node.arguments,body=args.find(isFunction),flags=chain.slice(2);
    const group={title:isFunction(args[0])?"":titleText(args[0],source),line:lineOf(node),flags,conditions:[],
      mode:flags.includes("serial")?"serial":flags.includes("parallel")?"parallel":null};
    groups.push(group);
    const skipped=flags.includes("skip")?"skip":flags.includes("fixme")?"fixme":context.skipped;
    if(body)visit(body.body,{...context,describe:[...context.describe,group],group,skipped});
  }

  function playwrightCall(chain,node,context){
    const args=node.arguments,name=chain[1];
    if(chain.length===1||(chain.length===2&&name==="only")){if(!context.test&&!context.hook)return declare(chain,node,context)}
    else if(MODIFIERS.has(name)&&chain.length<=3&&(chain.length===2||chain[2]==="only")){
      // Playwright makes a test of test.skip/fixme/fail(title, body) and test.skip/fixme/fail(title, details, body);
      // with any other arguments the call is a condition on the file, group or test it sits in.
      const declares=name!=="slow"&&!isFunction(args[0])&&(isFunction(args[1])||(args[1]?.type==="ObjectExpression"&&isFunction(args[2])));
      if(declares&&!context.test&&!context.hook)return declare(chain,node,context);
      if(!declares&&chain.length===2)return condition(chain,node,context);
    }
    else if(name==="describe"&&chain.length===3&&chain[2]==="configure"){
      const mode=args[0]?.type==="ObjectExpression"?args[0].properties.find(property=>(property.key?.name??property.key?.value)==="mode"):null;
      if(mode?.value?.type==="StringLiteral"){if(context.group)context.group.mode=mode.value.value;else fileScope.mode=mode.value.value}
      return;
    }
    else if(name==="describe"&&chain.slice(2).every(flag=>DESCRIBE_FLAGS.has(flag))){if(!context.test&&!context.hook)return describe(chain,node,context)}
    else if(HOOKS.has(name)&&chain.length===2){const body=args.find(isFunction);if(body)visit(body.body,{...context,hook:true});return}
    for(const child of children(node))visit(child,context);
  }

  function loop(node,context,kind,passes,body,head=[]){
    for(const child of head)visit(child,context);
    visit(body,{...context,loops:[...context.loops,{line:lineOf(node),kind,passes}]});
  }

  function visit(node,context){
    if(!node||typeof node.type!=="string")return;
    switch(node.type){
      case "CallExpression":case "OptionalCallExpression":{
        const chain=testChain(node.callee,bindings);
        if(chain)return playwrightCall(chain,node,context);
        const callee=node.callee,method=callee.type==="MemberExpression"&&!callee.computed?callee.property.name:null,callback=node.arguments.find(isFunction);
        if(method&&ITERATING.has(method)&&callback){
          const passes=LENGTH_KEEPING.has(method)?listLength(callee.object,constants):null;
          return loop(node,context,"."+method+"()",passes,callback.body,[callee.object,...node.arguments.filter(arg=>arg!==callback)]);
        }
        if(callee.type==="Identifier"&&!context.test&&!context.hook){
          if(!calls.has(callee.name))calls.set(callee.name,[]);
          calls.get(callee.name).push({line:lineOf(node),loops:context.loops.map(loop=>loop.passes),helper:context.helper?.name||null});
        }
        break;
      }
      case "ForOfStatement":case "ForInStatement":
        return loop(node,context,node.type==="ForOfStatement"?"for...of":"for...in",listLength(node.right,constants),node.body,[node.right]);
      case "ForStatement":return loop(node,context,"for",countedLoop(node),node.body,[node.init,node.test,node.update]);
      case "WhileStatement":case "DoWhileStatement":return loop(node,context,node.type==="WhileStatement"?"while":"do...while",null,node.body,[node.test]);
      case "IfStatement":
        visit(node.test,context);
        for(const branch of [node.consequent,node.alternate])visit(branch,{...context,conditional:[...context.conditional,lineOf(node)]});
        return;
      case "ConditionalExpression":
        visit(node.test,context);
        for(const branch of [node.consequent,node.alternate])visit(branch,{...context,conditional:[...context.conditional,lineOf(node)]});
        return;
      case "LogicalExpression":
        visit(node.left,context);visit(node.right,{...context,conditional:[...context.conditional,lineOf(node)]});
        return;
      case "FunctionDeclaration":case "FunctionExpression":case "ArrowFunctionExpression":
        // A function the walk did not enter as a describe body, a test body or a loop callback: tests declared in it
        // belong to whoever calls it, so they are marked with its name and counted by its calls.
        if(context.test||context.hook)break;
        {
          // A nameless function passed to some other call may run any number of times, so its tests' passes stay unknown.
          const name=node.id?.name||context.naming||null;
          visit(node.body,{...context,helper:{name:name||"a callback at line "+lineOf(node),anonymous:!name},loops:[],conditional:[],naming:null});
        }
        return;
      case "VariableDeclarator":
        visit(node.init,{...context,naming:node.id.type==="Identifier"?node.id.name:null});
        return;
    }
    for(const child of children(node))visit(child,{...context,naming:null});
  }

  visit(ast.program,{describe:[],group:null,loops:[],conditional:[],helper:null,test:null,hook:false,skipped:null,naming:null});

  // A helper's tests are made once for each call of it outside test bodies, times the passes of the loops around the call.
  const helperRuns=(name,seen=new Set())=>{
    if(seen.has(name))return null;
    let total=0;
    for(const call of calls.get(name)||[]){
      if(call.loops.some(passes=>passes==null))return null;
      const outer=call.helper?helperRuns(call.helper,new Set([...seen,name])):1;
      if(outer==null)return null;
      total+=call.loops.reduce((product,passes)=>product*passes,1)*outer;
    }
    return total;
  };
  for(const test of tests){
    const inner=test.loops.some(loop=>loop.passes==null)?null:test.loops.reduce((product,loop)=>product*loop.passes,1);
    const outer=test.helperAnonymous?null:test.helper?helperRuns(test.helper):1;
    test.runs=inner==null||outer==null?null:inner*outer;
    test.parameterised=test.loops.length>0||Boolean(test.helper)||/\$\{/.test(test.title)||test.describe.some(title=>/\$\{/.test(title));
    test.conditions=[...fileScope.conditions,...test.groups.flatMap(group=>group.conditions),...test.conditions].map(({kind,line,scope,when,reason})=>({kind,line,scope,when,reason}));
    delete test.groups;delete test.helperAnonymous;
  }
  return {file,tests,groups:groups.map(({title,line,flags,mode})=>({title,line,flags,mode})),conditions,mode:fileScope.mode||null};
}

function scriptFiles(dir,wanted){
  const files=[];
  const walk=folder=>{
    for(const entry of readdirSync(folder,{withFileTypes:true})){
      const path=join(folder,entry.name);
      if(entry.isDirectory()){if(entry.name!=="node_modules")walk(path)}
      else if(wanted(entry.name))files.push(relative(dir,path).replace(/\\/g,"/"));
    }
  };
  walk(dir);
  return files.sort();
}

export function specFiles(dir){return scriptFiles(dir,name=>SPEC_FILE.test(name))}

export function suiteTests(dir){
  return specFiles(dir).map(file=>{
    try{return specTests(readFileSync(join(dir,file),"utf8"),file)}
    catch(error){throw new Error(file+" cannot be parsed: "+(error?.message||error))}
  });
}

// A helper module (a script in the suite's folder that is not a spec file) that declares tests adds them to every spec
// that calls it, which this script does not follow, so such a module is reported instead of being left uncounted.
export function testsOutsideSpecs(dir){
  const found=[];
  for(const file of scriptFiles(dir,name=>/\.[cm]?[jt]sx?$/.test(name)&&!SPEC_FILE.test(name))){
    let parsed;
    try{parsed=specTests(readFileSync(join(dir,file),"utf8"),file)}catch{continue}
    if(parsed.tests.length)found.push({file,tests:parsed.tests.length,lines:parsed.tests.map(test=>test.line)});
  }
  return found;
}

// The counts the script prints: tests declared (each call that declares a test, which is what the ledger cites) and tests
// in a run (what Playwright makes of them, a declaration in a loop counting once per pass). The first three buckets
// share out every declared test; the marks are counted within them.
export function suiteCounts(suite){
  const all=suite.flatMap(file=>file.tests),sum=list=>list.reduce((total,test)=>total+(test.runs??1),0);
  const conditions=suite.flatMap(file=>file.conditions),looped=all.filter(test=>test.loops.length),inHelper=all.filter(test=>!test.loops.length&&test.helper);
  return {
    files:suite.length,declared:all.length,inRun:sum(all),inRunKnown:all.every(test=>test.runs!=null),
    plain:all.filter(test=>!test.loops.length&&!test.helper).length,
    looped:looped.length,loopedRuns:sum(looped),inHelper:inHelper.length,inHelperRuns:sum(inHelper),
    unknownRuns:all.filter(test=>test.runs==null).length,
    loopedUnknown:looped.filter(test=>test.runs==null).length,inHelperUnknown:inHelper.filter(test=>test.runs==null).length,
    only:all.filter(test=>/(^|\.)only$/.test(test.kind)).length,
    declaredSkip:all.filter(test=>test.kind.startsWith("skip")).length,
    declaredFixme:all.filter(test=>test.kind.startsWith("fixme")).length,
    declaredFail:all.filter(test=>test.kind.startsWith("fail")).length,
    inSkippedGroup:all.filter(test=>test.skipped&&!/^(skip|fixme)/.test(test.kind)).length,
    conditional:all.filter(test=>test.conditional).length,
    conditionallySkipped:all.filter(test=>test.conditions.some(item=>item.kind==="skip"||item.kind==="fixme")).length,
    groups:suite.reduce((total,file)=>total+file.groups.length,0),
    serialGroups:suite.reduce((total,file)=>total+file.groups.filter(group=>group.mode==="serial").length+(file.mode==="serial"?1:0),0),
    conditions:conditions.length,
    conditionScopes:Object.fromEntries(["file","describe","hook","test"].map(scope=>[scope,conditions.filter(item=>item.scope===scope).length])),
  };
}

// Ledger citations. A row's "classic sources" cell names the tests it carries over by spec file and title:
//   queue.spec.js "Codex follow-ups use the native persistent queue"   the test with exactly this title
//   native-providers.spec.js "the model menu opens on the checked"…    the one test whose title starts so ("..." works too)
//   queue.spec.js (all 2)                                              every test of the file, which must have exactly 2
// Titles of one file follow its name, separated by commas, and files are separated by semicolons. Inside quotes a
// backslash takes the next character as it is (\" and \| in particular). A title that only its describe path tells apart
// is cited with that path, its parts joined by " › ". Titles are cited rather than lines because lines move whenever a
// test is added above them, while a title changes only when its test does.
const PATH_JOIN=" › ";
const testPath=test=>[...test.describe,test.title].join(PATH_JOIN);
const FILE_NAME=/^`?([\w.\/-]+\.(?:spec|test)\.[cm]?[jt]sx?)`?/;

export function parseSources(cell){
  const refs=[],problems=[],text=String(cell||"");
  let index=0,file=null;
  while(index<text.length){
    const char=text[index];
    if(char===";"){file=null;index++;continue}
    if(/[\s,]/.test(char)){index++;continue}
    if(char==='"'){
      let end=index+1,value="";
      while(end<text.length&&text[end]!=='"'){if(text[end]==="\\"&&end+1<text.length){value+=text[end+1];end+=2}else value+=text[end++]}
      if(end>=text.length){problems.push("a quote that is not closed: "+text.slice(index,index+40));break}
      end++;
      const prefix=text.startsWith("…",end)?1:text.startsWith("...",end)?3:0;
      if(file)refs.push({file,text:value,prefix:prefix>0});else problems.push("a title with no spec file before it: \""+value+"\"");
      index=end+prefix;continue;
    }
    const all=/^\(all (\d+)\)/.exec(text.slice(index));
    if(all){if(file)refs.push({file,all:Number(all[1])});else problems.push("(all "+all[1]+") with no spec file before it");index+=all[0].length;continue}
    const name=FILE_NAME.exec(text.slice(index));
    if(name){file=name[1];index+=name[0].length;continue}
    problems.push("cannot read \""+text.slice(index,index+40)+"\"");break;
  }
  return {refs,problems};
}

function splitRow(line){
  const cells=[];let cell="";
  for(let index=0;index<line.length;index++){
    if(line[index]==="\\"&&index+1<line.length){cell+=line[index]+line[index+1];index++;continue}
    if(line[index]==="|"){cells.push(cell.trim());cell="";continue}
    cell+=line[index];
  }
  cells.push(cell.trim());
  return cells.slice(1,line.trim().endsWith("|")?-1:undefined);
}

// Reads the ledger's table rows: a row is a table line whose first cell is an id LEDGER-<area>-<n>, and its citations
// come from the column the table's header names "classic sources".
export const LEDGER_ID=/^LEDGER-[A-Z][A-Z0-9]*-\d+$/;
export function parseLedger(text){
  const rows=[],problems=[];let header=null;
  String(text||"").split(/\r?\n/).forEach((line,index)=>{
    if(!line.trim().startsWith("|")){header=null;return}
    const cells=splitRow(line.trim()),names=cells.map(cell=>cell.toLowerCase());
    if(names.includes("classic sources")){header={sources:names.indexOf("classic sources"),status:names.indexOf("status")};return}
    if(!/^LEDGER-/.test(cells[0]))return;
    const number=index+1;
    if(!LEDGER_ID.test(cells[0]))problems.push("line "+number+": "+cells[0]+" is not an id of the form LEDGER-<AREA>-<n>");
    if(!header){problems.push("line "+number+": "+cells[0]+" is in a table with no \"classic sources\" column");return}
    const sources=parseSources(cells[header.sources]);
    for(const problem of sources.problems)problems.push("line "+number+" ("+cells[0]+"): "+problem);
    rows.push({id:cells[0],line:number,refs:sources.refs,status:header.status>=0?cells[header.status]||"":""});
  });
  const seen=new Map();
  for(const row of rows){if(seen.has(row.id))problems.push("line "+row.line+": "+row.id+" is also the id of line "+seen.get(row.id));else seen.set(row.id,row.line)}
  return {rows,problems};
}

function refText(ref){
  return ref.file+" "+(ref.all!=null?"(all "+ref.all+")":"\""+ref.text+"\""+(ref.prefix?"…":""));
}

export function citedTests(ref,byFile){
  const tests=byFile.get(ref.file)||[];
  if(ref.all!=null)return tests;
  const subject=ref.text.includes(PATH_JOIN)?testPath:test=>test.title;
  return tests.filter(test=>ref.prefix?subject(test).startsWith(ref.text):subject(test)===ref.text);
}

// Checks the ledger against the suite: every test must be cited, and every citation must name what it says it names
// (one test for a title, every test of the file for (all n)). outside lists helper modules that declare tests
// (testsOutsideSpecs), which the ledger cannot cite and the check therefore refuses.
export function checkLedger(suite,ledgerText,{outside=[]}={}){
  const {rows,problems}=parseLedger(ledgerText);
  for(const item of outside)problems.push(item.file+" declares "+item.tests+" test"+(item.tests>1?"s":"")+" outside a spec file (line "+item.lines.join(", ")+"); move them into a spec file so they can be counted and cited");
  const byFile=new Map(suite.map(file=>[file.file,file.tests])),cited=new Map(),missing=[];
  for(const row of rows)for(const ref of row.refs){
    const where=row.id+" (line "+row.line+"): "+refText(ref);
    if(!byFile.has(ref.file)){missing.push(where+" names no spec file of the suite");continue}
    const found=citedTests(ref,byFile);
    if(ref.all!=null&&found.length!==ref.all){missing.push(where+": the file has "+found.length+" tests");continue}
    if(ref.all==null&&found.length!==1){missing.push(where+(found.length?" matches "+found.length+" tests; a title names one":" matches no test"));continue}
    for(const test of found){if(!cited.has(test))cited.set(test,[]);cited.get(test).push(row.id)}
  }
  const uncited=suite.flatMap(file=>file.tests.filter(test=>!cited.has(test)).map(test=>({test,cite:citation(test,file.tests)})));
  const twice=[...cited].filter(([,ids])=>new Set(ids).size>1).map(([test,ids])=>({test,ids:[...new Set(ids)]}));
  return {rows,uncited,missing,problems,twice,ok:!uncited.length&&!missing.length&&!problems.length};
}

const quoteTitle=text=>"\""+text.replace(/[\\"|`*_<>\[\]]/g,"\\$&")+"\"";
// Splits a title into words, keeping a ${...} part whole so that a cut never falls inside one.
function titleWords(title){
  const words=[];let word="",depth=0;
  for(let index=0;index<title.length;index++){
    const char=title[index];
    if(char==="$"&&title[index+1]==="{"){depth++;word+="${";index++;continue}
    if(char==="}"&&depth>0)depth--;
    if(char===" "&&depth===0){words.push(word);word="";continue}
    word+=char;
  }
  words.push(word);
  return words;
}

// The shortest citation that names one test among its file's: the title's first words (at least minWords of them) when
// they are enough, the whole title when it is not, and the describe path with it when only the path tells it apart.
export function citation(test,fileTests,{minWords=6}={}){
  const file=test.file,count=(ref)=>citedTests(ref,new Map([[file,fileTests]])).length;
  // A citation with the describe path is matched against paths only when it holds the separator, so it takes at least
  // the path's words, the separator and one word of the title.
  const pathWords=test.describe.length?titleWords(test.describe.join(PATH_JOIN)).length+2:0;
  for(const [subject,least] of [[test.title,0],[testPath(test),pathWords]]){
    const words=titleWords(subject);
    for(let take=Math.min(Math.max(minWords,least),words.length);take<=words.length;take++){
      const text=words.slice(0,take).join(" "),ref={file,text,prefix:take<words.length};
      if(count(ref)===1)return file+" "+quoteTitle(text)+(ref.prefix?"…":"");
    }
  }
  return file+" "+quoteTitle(testPath(test));
}

function pad(value,width){return String(value).padStart(width)}

function countsReport(suite,dir,outside=[]){
  const counts=suiteCounts(suite),lines=[],plus=counts.inRunKnown?"":"+";
  lines.push("Classic e2e suite "+dir+", parsed without running: "+counts.files+" files, "+counts.declared+" tests declared, "+counts.inRun+plus+" in a run.");
  lines.push("");
  lines.push("declared  in a run  file");
  for(const file of suite){
    const runs=file.tests.reduce((total,test)=>total+(test.runs??1),0),unknown=file.tests.some(test=>test.runs==null);
    lines.push(pad(file.tests.length,8)+pad(runs+(unknown?"+":""),10)+"  "+file.file);
  }
  lines.push(pad(counts.declared,8)+pad(counts.inRun+plus,10)+"  total");
  lines.push("");
  lines.push("How each kind was counted. A declared test is one call that declares a test (test(), test.only(), or");
  lines.push("test.skip/fixme/fail(title, body)), which is what the ledger cites; a test in a run is what Playwright makes of it.");
  const rule=(number,text)=>lines.push(pad(number,6)+"  "+text),more=text=>lines.push("        "+text);
  rule(counts.plain,"declared outside any loop or helper function: one test each, declared and in a run.");
  rule(counts.looped,"declared inside a loop (for...of, for...in, for, while, or a forEach/map/flatMap callback): one declared test");
  more("each, its title as written, with ${...} for the parts each pass fills in. In a run they make "+counts.loopedRuns+(counts.loopedUnknown?"+":"")+" tests,");
  more("one per pass, the passes counted from the list the loop walks when the file writes it out.");
  if(counts.loopedUnknown)more(counts.loopedUnknown+" whose list is built at run time count as 1, shown with a +.");
  rule(counts.inHelper,"declared inside a helper function: one declared test each. In a run they make "+counts.inHelperRuns+(counts.inHelperUnknown?"+":"")+" tests, one per");
  more("call of the helper outside test bodies, times the passes of the loops around the call.");
  if(counts.inHelperUnknown)more(counts.inHelperUnknown+" in a callback whose calls cannot be counted count as 1, shown with a +.");
  rule(counts.declared,"declared in all, "+counts.inRun+plus+" in a run.");
  lines.push("Marks, counted within the above (shown by --list):");
  rule(counts.only,"test.only");
  rule(counts.declaredSkip+counts.declaredFixme+counts.declaredFail,"test.skip, test.fixme or test.fail with a title and a body ("+counts.declaredSkip+" skip, "+counts.declaredFixme+" fixme, "+counts.declaredFail+" fail)");
  rule(counts.inSkippedGroup,"inside test.describe.skip or test.describe.fixme");
  rule(counts.conditional,"declared under an if, ?: or && (conditional)");
  rule(counts.conditionallySkipped,"skipped when a condition holds: test.skip(condition, reason) and the like, "+counts.conditions+" calls ("+counts.conditionScopes.file+" on a whole file,");
  more(counts.conditionScopes.describe+" on a group, "+counts.conditionScopes.hook+" in a hook, "+counts.conditionScopes.test+" inside a test)");
  lines.push("Not tests:");
  rule(counts.groups,"test.describe groups (also .serial, .parallel, .only, .skip, .fixme, or with no title; "+counts.serialGroups+" serial): their titles");
  more("make each test's describe path.");
  rule("","Hooks, test.step, test.use, test.setTimeout, test.info, test.describe.configure and the conditions above.");
  for(const item of outside)lines.push("Not counted: "+item.file+" declares "+item.tests+" test"+(item.tests>1?"s":"")+" outside a spec file (line "+item.lines.join(", ")+").");
  return lines.join("\n");
}

function listReport(suite){
  const lines=[];
  for(const file of suite)for(const test of file.tests){
    const marks=[test.runs!==1?"x"+(test.runs??"?"):"",test.kind!=="test"?test.kind:"",test.skipped&&test.kind==="test"?"in a "+test.skipped+" group":"",
      test.conditional?"conditional":"",test.helper?"in "+test.helper:"",...test.conditions.map(item=>item.kind+" when "+item.when)].filter(Boolean);
    lines.push(file.file+":"+test.line+"  "+(marks.length?"["+marks.join("; ")+"] ":"")+testPath(test));
  }
  return lines.join("\n");
}

function checkReport(result,suite,ledgerPath){
  const counts=suiteCounts(suite),lines=[];
  const citedCount=counts.declared-result.uncited.length;
  lines.push("Ledger "+ledgerPath+": "+result.rows.length+" rows cite "+citedCount+" of the "+counts.declared+" tests declared in "+counts.files+" spec files ("+counts.inRun+" in a run).");
  if(result.uncited.length){
    lines.push("","Tests no row cites ("+result.uncited.length+"):");
    for(const {test,cite} of result.uncited)lines.push("  "+test.file+":"+test.line+"  cite as: "+cite);
  }
  if(result.missing.length){
    lines.push("","Citations that name no test of the suite ("+result.missing.length+"):");
    for(const item of result.missing)lines.push("  "+item);
  }
  if(result.problems.length){
    lines.push("","Ledger lines that cannot be read ("+result.problems.length+"):");
    for(const item of result.problems)lines.push("  "+item);
  }
  if(result.twice.length)lines.push("","Tests cited by more than one row: "+result.twice.length+" (allowed: a test can pin more than one behaviour).");
  if(result.ok)lines.push("","Every test is cited by a row, and every citation names a test.");
  return lines.join("\n");
}

const USAGE="Usage: node scripts/ui-ledger.mjs [--list | --json | --check] [--dir <e2e folder>] [--ledger <ledger.md>]";

// Returns the exit code: 0, 1 when --check finds a test no row cites or a citation that names no test, 2 when the
// arguments, the suite or the ledger cannot be read. An unknown argument is refused, so that a mistyped --check never
// passes as a plain count.
export function main(argv=process.argv.slice(2),{log=console.log,cwd=process.cwd()}={}){
  const flags=new Set(["--list","--json","--check"]),values=new Set(["--dir","--ledger"]),options={};
  for(let index=0;index<argv.length;index++){
    const arg=argv[index];
    if(flags.has(arg))options[arg]=true;
    else if(values.has(arg)&&index+1<argv.length)options[arg]=argv[++index];
    else{log("Unknown or incomplete argument "+JSON.stringify(arg)+".\n"+USAGE);return 2}
  }
  if([...flags].filter(flag=>options[flag]).length>1){log("Pick one of --list, --json and --check.\n"+USAGE);return 2}
  const dir=resolve(cwd,options["--dir"]||join(root,"ui","e2e")),ledgerPath=resolve(cwd,options["--ledger"]||join(root,"docs","ui-spec","ledger.md"));
  const shown=relative(cwd,dir).replace(/\\/g,"/")||".";
  let suite,outside;
  try{suite=suiteTests(dir);outside=testsOutsideSpecs(dir)}catch(error){log("Cannot read the suite in "+dir+": "+(error?.message||error));return 2}
  if(options["--json"]){
    log(JSON.stringify({dir:shown,counts:suiteCounts(suite),outside,files:suite.map(file=>({...file,tests:file.tests.map(test=>({...test,cite:citation(test,file.tests)}))}))},null,1));
    return 0;
  }
  if(options["--list"]){log(listReport(suite));return 0}
  if(options["--check"]){
    let text;
    try{text=readFileSync(ledgerPath,"utf8")}catch(error){log("Cannot read the ledger "+ledgerPath+": "+(error?.message||error));return 2}
    const result=checkLedger(suite,text,{outside});
    log(checkReport(result,suite,relative(cwd,ledgerPath).replace(/\\/g,"/")));
    return result.ok?0:1;
  }
  log(countsReport(suite,shown,outside));
  return 0;
}

if(resolve(process.argv[1]||"")===fileURLToPath(import.meta.url))process.exitCode=main();
