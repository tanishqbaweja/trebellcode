// Lists every test of the classic UI's Playwright suite (ui/e2e) by parsing the spec files, without running them, and
// checks the carry-over ledger (docs/ui-spec/ledger.md), the list of the classic UI's behaviours the new UI has to carry
// over, against that list: every test must be cited by a ledger row, and every citation must name a test that exists.
//
//   node scripts/ui-ledger.mjs            counts per file and in total, and how each kind of declaration was counted
//   node scripts/ui-ledger.mjs --list     every test: file:line, its kind, its describe path and title
//   node scripts/ui-ledger.mjs --json     everything above as JSON
//   node scripts/ui-ledger.mjs --check    tests no ledger row cites and citations that name no test; exit code 1 if any
//   --dir <folder> and --ledger <file> read another suite or ledger (the unit test uses them on fixtures).
// A spec file whose tests the script cannot all see is named by every report, and --check fails on it, so that the check
// never passes on a suite it has not read in full: a file whose test comes from a module the script cannot follow to
// Playwright's test, a file with a test.skip, test.fixme or test.fail call it cannot read as a test or as a condition,
// and a file in which it finds no test.
// Exit code 2 means the arguments, a spec file or the ledger could not be read.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

const root=fileURLToPath(new URL("..",import.meta.url));
// Playwright's default testMatch, which ui/playwright.config.mjs keeps: a file under testDir named *.spec.* or *.test.*.
export const SPEC_FILE=/\.(spec|test)\.[cm]?[jt]sx?$/;
// Playwright's test module under both names a spec can import it by: @playwright/test, and playwright/test, which is the
// module @playwright/test passes on from the playwright package.
const PLAYWRIGHT_MODULES=new Set(["@playwright/test","playwright/test"]);
const notExported="the module does not export it as Playwright's test or a test made from it with test.extend() or mergeTests()";
// A callback given to one of these array methods runs for the list's items, so a test declared in it is parameterised.
const ITERATING=new Set(["forEach","map","flatMap","filter","some","every","find","reduce"]);
// forEach, map and flatMap run their callback once per item, and entries, keys and values give as many items as the
// list they are called on, so the list's length is what they count; the other methods above may stop early.
const LENGTH_KEEPING=new Set(["forEach","map","flatMap","entries","keys","values"]);
const MODIFIERS=new Set(["skip","fixme","fail","slow"]);
const DESCRIBE_FLAGS=new Set(["serial","parallel","only","skip","fixme"]);
const HOOKS=new Set(["beforeEach","afterEach","beforeAll","afterAll"]);
const FUNCTIONS=new Set(["FunctionDeclaration","FunctionExpression","ArrowFunctionExpression","ObjectMethod","ClassMethod","ClassPrivateMethod"]);
const isFunction=node=>Boolean(node)&&(node.type==="ArrowFunctionExpression"||node.type==="FunctionExpression");

function parserPlugins(file){
  if(/\.[cm]?tsx$/.test(file))return ["typescript","jsx"];
  if(/\.[cm]?ts$/.test(file))return ["typescript"];
  return ["jsx"];
}
const parseModule=(source,file)=>parse(source,{sourceType:"module",plugins:parserPlugins(file),errorRecovery:false});

// A title as written: literal text stays as it is and each computed part shows as ${its source}, so a title built in a
// loop reads as one template, for example "keeps the pick (${mode})".
function titleText(node,source){
  if(!node)return "";
  if(node.type==="StringLiteral")return node.value;
  if(node.type==="TemplateLiteral")return node.quasis.map((quasi,index)=>quasi.value.cooked+(index<node.expressions.length?"${"+source.slice(node.expressions[index].start,node.expressions[index].end)+"}":"")).join("");
  if(node.type==="BinaryExpression"&&node.operator==="+")return titleText(node.left,source)+titleText(node.right,source);
  return "${"+source.slice(node.start,node.end)+"}";
}

const SKIPPED_KEYS=new Set(["loc","start","end","extra","leadingComments","trailingComments","innerComments","range",
  // TypeScript's type annotations hold no code that runs.
  "typeAnnotation","typeParameters","typeArguments","returnType","superTypeParameters","predicate"]);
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

// Scopes as JavaScript makes them: a file, a block, a function (its parameters, its var declarations and what its body
// declares), a for loop's own variables, a switch and a catch clause. A name is looked up from the innermost scope
// outwards, so a name declared again in an inner scope hides the outer one there, as it does when the file runs.
const newScope=parent=>({parent,names:new Map()});
function lookup(scope,name){
  for(let current=scope;current;current=current.parent)if(current.names.has(name))return current.names.get(name);
  return null;
}
function bind(scope,name,details){
  const binding={name,scope,init:null,...details};
  scope.names.set(name,binding);
  return binding;
}
const holdsFunction=binding=>binding.kind==="function"||isFunction(binding.init);

function patternNames(pattern,names=[]){
  if(!pattern)return names;
  if(pattern.type==="Identifier")names.push(pattern.name);
  else if(pattern.type==="ObjectPattern")for(const property of pattern.properties)patternNames(property.type==="RestElement"?property.argument:property.value,names);
  else if(pattern.type==="ArrayPattern")for(const element of pattern.elements)patternNames(element,names);
  else if(pattern.type==="RestElement")patternNames(pattern.argument,names);
  else if(pattern.type==="AssignmentPattern")patternNames(pattern.left,names);
  else if(pattern.type==="TSParameterProperty")patternNames(pattern.parameter,names);
  return names;
}

// unit holds what one module's walk shares: the binding each declaration made (declared), the module's path (from) for
// following its imports, and the modules already read in this run (modules).
function declareVariables(declaration,scope,unit){
  for(const item of declaration.declarations){
    if(item.id.type==="Identifier")unit.declared.set(item,bind(scope,item.id.name,{kind:declaration.kind,init:item.init||null}));
    else for(const name of patternNames(item.id))bind(scope,name,{kind:declaration.kind});
  }
}

// Declares what a list of statements declares at its own level: let, const, function and class declarations, exported
// or not. A file's or a function's var declarations (vars) belong to all of it, wherever they sit outside inner functions.
function declareStatements(statements,scope,unit,{vars=false}={}){
  for(const statement of statements){
    const node=statement.type==="ExportNamedDeclaration"||statement.type==="ExportDefaultDeclaration"?statement.declaration:statement;
    if(node?.type==="VariableDeclaration"&&node.kind!=="var")declareVariables(node,scope,unit);
    else if((node?.type==="FunctionDeclaration"||node?.type==="ClassDeclaration")&&node.id)
      unit.declared.set(node,bind(scope,node.id.name,{kind:node.type==="FunctionDeclaration"?"function":"class",init:node}));
  }
  const hoist=node=>{
    if(!node||typeof node.type!=="string"||FUNCTIONS.has(node.type))return;
    if(node.type==="VariableDeclaration"&&node.kind==="var")declareVariables(node,scope,unit);
    for(const child of children(node))hoist(child);
  };
  if(vars)for(const statement of statements)hoist(statement);
}

function declareImports(program,scope,unit){
  for(const node of program.body){
    if(node.type!=="ImportDeclaration"||node.importKind==="type"||node.importKind==="typeof")continue;
    for(const spec of node.specifiers){
      if(spec.importKind==="type"||spec.importKind==="typeof")continue;
      const imported=spec.type==="ImportSpecifier"?spec.imported.name??spec.imported.value:spec.type==="ImportDefaultSpecifier"?"default":"*";
      bind(scope,spec.local.name,{kind:"import",source:node.source.value,imported,unit,line:node.loc.start.line});
    }
  }
}

const MODULE_EXTENSIONS=["",".js",".mjs",".cjs",".ts",".mts",".cts",".jsx",".tsx"];
const isFile=path=>{try{return statSync(path).isFile()}catch{return false}};
// The file a relative import names: as written, with an extension added, as a folder's index, or for a .js name the .ts
// file, which TypeScript lets an import name by its .js name.
function resolveModule(from,source){
  const base=resolve(dirname(from),source);
  const candidates=[...MODULE_EXTENSIONS.map(extension=>base+extension),...MODULE_EXTENSIONS.slice(1).map(extension=>join(base,"index"+extension))];
  if(/\.[cm]?js$/.test(base))candidates.push(base.replace(/js$/,"ts"),base.replace(/js$/,"tsx"));
  return candidates.find(isFile)||null;
}

// What an import gives as far as Playwright's test goes: the names its module exports as Playwright's test or a test
// made from it (tests), and when the script cannot follow the import, why not (why). Playwright's module exports its
// test as test and as its default export.
function importedModule(binding){
  if(binding.module)return binding.module;
  const {source,unit}=binding;
  let module;
  if(PLAYWRIGHT_MODULES.has(source))module={tests:new Set(["test","default"]),playwright:true};
  else if(!/^(\.{1,2}(\/|$)|\/)/.test(source))module={tests:new Set(),why:"it is a package other than Playwright's test module"};
  else if(!unit.from)module={tests:new Set(),why:"the script was not told the spec file's folder"};
  else{
    const path=resolveModule(unit.from,source);
    module=path?moduleExports(path,unit.modules):{tests:new Set(),why:"there is no such file"};
  }
  binding.module=module;
  return module;
}

// The names a local module exports as Playwright's test or a test made from it, following the module's own imports and
// re-exports. Each module is read once per run; one that cannot be read or parsed exports none, and says why.
function moduleExports(path,modules){
  if(modules.has(path))return modules.get(path)||{tests:new Set(),why:"the module imports itself back"};
  modules.set(path,null);
  const unit={declared:new Map(),from:path,modules},scope=newScope(null),tests=new Set();
  let program;
  try{program=parseModule(readFileSync(path,"utf8"),path).program}
  catch(error){
    const result={tests,why:"the module cannot be read or parsed ("+(error?.message||error)+")"};
    modules.set(path,result);
    return result;
  }
  declareImports(program,scope,unit);
  declareStatements(program.body,scope,unit,{vars:true});
  for(const node of program.body){
    if(node.type==="ExportNamedDeclaration"&&node.exportKind!=="type"){
      if(node.declaration?.type==="VariableDeclaration")for(const item of node.declaration.declarations)if(isTestBinding(unit.declared.get(item)))tests.add(item.id.name);
      for(const spec of node.specifiers){
        if(spec.type==="ExportNamespaceSpecifier"||spec.exportKind==="type")continue;
        const exported=spec.exported.name??spec.exported.value,local=spec.type==="ExportDefaultSpecifier"?"default":spec.local.name??spec.local.value;
        if(isTestBinding(node.source?{kind:"import",source:node.source.value,imported:local,unit}:lookup(scope,local)))tests.add(exported);
      }
    }
    else if(node.type==="ExportAllDeclaration"&&!node.exported&&node.exportKind!=="type"){
      for(const name of importedModule({source:node.source.value,unit}).tests)if(name!=="default")tests.add(name);
    }
    else if(node.type==="ExportDefaultDeclaration"&&isTestValue(node.declaration,scope))tests.add("default");
  }
  const result={tests};
  modules.set(path,result);
  return result;
}

// Whether a name holds Playwright's test or a test made from it: imported from Playwright's module (as test, or as its
// default export, which is the test itself), imported from a local module that exports one, or a variable holding one.
function isTestBinding(binding){
  if(!binding)return false;
  if(binding.isTest===undefined){
    // No test while it is worked out, so that a name defined through itself is none.
    binding.isTest=false;
    binding.isTest=binding.kind==="import"?importedModule(binding).tests.has(binding.imported)
      :binding.kind!=="function"&&binding.kind!=="class"&&isTestValue(binding.init,binding.scope);
  }
  return binding.isTest;
}

// The members of a name that are Playwright's test: test on Playwright's module imported whole or as its default export
// (the test itself, which carries every export as a member), and a local module's tests on that module imported whole.
function testMembers(binding){
  if(binding?.kind!=="import"||(binding.imported!=="*"&&binding.imported!=="default"))return new Set();
  const module=importedModule(binding);
  return module.playwright?new Set(["test"]):binding.imported==="*"?module.tests:new Set();
}

// Whether an expression gives Playwright's test or a test made from it: such a name, a module's test member,
// test.extend(...) of one, or mergeTests(...).
function isTestValue(node,scope){
  if(!node)return false;
  switch(node.type){
    case "Identifier":return isTestBinding(lookup(scope,node.name));
    case "MemberExpression":return !node.computed&&node.object.type==="Identifier"&&testMembers(lookup(scope,node.object.name)).has(node.property.name);
    case "CallExpression":{
      const callee=node.callee;
      if(callee.type==="MemberExpression"&&!callee.computed&&callee.property.name==="extend")return isTestValue(callee.object,scope);
      const binding=callee.type==="Identifier"?lookup(scope,callee.name):null;
      return binding?.kind==="import"&&PLAYWRIGHT_MODULES.has(binding.source)&&binding.imported==="mergeTests";
    }
    case "TSAsExpression":case "TSSatisfiesExpression":case "TSNonNullExpression":case "ParenthesizedExpression":return isTestValue(node.expression,scope);
  }
  return false;
}

// The member chain of a call's callee, for example test.describe.serial(...) gives ["test","describe","serial"], or null
// when the callee does not start at Playwright's test.
function testChain(callee,scope){
  const chain=[];let node=callee;
  while(node&&(node.type==="MemberExpression"||node.type==="OptionalMemberExpression")&&!node.computed){chain.unshift(node.property.name);node=node.object}
  if(node?.type!=="Identifier")return null;
  const binding=lookup(scope,node.name);
  if(chain.length&&testMembers(binding).has(chain[0]))return ["test",...chain.slice(1)];
  return isTestBinding(binding)?["test",...chain]:null;
}

// The type an expression has when the file runs, as far as the file shows it: "string", "function", "object" (null
// included, as typeof says), "other" (a boolean, a number or undefined), "absent" (no argument) or "unknown".
function typeOf(node,scope,seen=new Set()){
  if(!node)return "absent";
  switch(node.type){
    case "StringLiteral":case "TemplateLiteral":return "string";
    case "ArrowFunctionExpression":case "FunctionExpression":case "ClassExpression":return "function";
    case "ObjectExpression":case "ArrayExpression":case "NewExpression":case "RegExpLiteral":case "NullLiteral":return "object";
    case "BooleanLiteral":case "NumericLiteral":case "BigIntLiteral":case "UpdateExpression":return "other";
    case "UnaryExpression":return node.operator==="typeof"?"string":"other";
    case "BinaryExpression":{
      if(node.operator!=="+")return "other";
      const left=typeOf(node.left,scope,seen),right=typeOf(node.right,scope,seen);
      return left==="string"||right==="string"?"string":left==="unknown"||right==="unknown"?"unknown":"other";
    }
    case "LogicalExpression":case "ConditionalExpression":{
      const [first,second]=node.type==="LogicalExpression"?[node.left,node.right]:[node.consequent,node.alternate];
      const left=typeOf(first,scope,seen),right=typeOf(second,scope,seen);
      return left===right?left:"unknown";
    }
    case "Identifier":{
      const binding=lookup(scope,node.name);
      if(!binding)return node.name==="undefined"?"other":"unknown";
      if(binding.kind==="function"||binding.kind==="class")return "function";
      if(!binding.init||seen.has(binding))return "unknown";
      return typeOf(binding.init,binding.scope,new Set([...seen,binding]));
    }
    case "TSAsExpression":case "TSSatisfiesExpression":case "TSNonNullExpression":case "ParenthesizedExpression":return typeOf(node.expression,scope,seen);
  }
  return "unknown";
}

// Playwright makes a test of test.skip/fixme/fail(title, body) and (title, details, body), checking as the file runs
// that the title is a string, the details an object and the body a function; any other call of them is a condition on
// the file, group or test it sits in: (), (condition), (condition, reason) or (callback, reason). The script reads the
// arguments' types from the file. When the file leaves both readings open it says so rather than guess, since a guess
// either way could add a test that is not there or hide one and mark the tests around it.
function modifierReading(args,scope){
  const [title,second,third]=[0,1,2].map(index=>typeOf(args[index],scope)),may=(type,wanted)=>type===wanted||type==="unknown";
  if(!may(title,"string")||!(may(second,"function")||(args.length>=3&&may(second,"object")&&may(third,"function"))))return "condition";
  return title==="string"||second==="function"||args.length>=3?"test":"unclear";
}

// How many items a loop's list has, when the file writes the list out: an array literal, a name that holds one (looked
// up through the scopes around the loop, so a name declared again inside hides the outer list), Object.keys/values/entries
// of an object literal, Array.from({length:n}), or a length-keeping call on such a list. Anything else (a list built at
// run time, or a parameter) gives null: the script then cannot say how many tests the loop makes.
function listLength(node,scope,seen=new Set()){
  if(!node)return null;
  if(node.type==="ArrayExpression"){
    let length=0;
    for(const element of node.elements){
      if(!element)return null;
      if(element.type==="SpreadElement"){const spread=listLength(element.argument,scope,seen);if(spread==null)return null;length+=spread}
      else length++;
    }
    return length;
  }
  if(node.type==="ObjectExpression")return node.properties.every(property=>property.type==="ObjectProperty")?node.properties.length:null;
  if(node.type==="StringLiteral")return [...node.value].length;
  if(node.type==="TSAsExpression"||node.type==="TSSatisfiesExpression"||node.type==="TSNonNullExpression")return listLength(node.expression,scope,seen);
  if(node.type==="Identifier"){
    const binding=lookup(scope,node.name);
    if(!binding?.init||binding.kind==="function"||binding.kind==="class"||seen.has(binding))return null;
    return listLength(binding.init,binding.scope,new Set([...seen,binding]));
  }
  if(node.type==="CallExpression"&&node.callee.type==="MemberExpression"&&!node.callee.computed){
    const object=node.callee.object,method=node.callee.property.name;
    const global=name=>object.type==="Identifier"&&object.name===name&&!lookup(scope,name);
    if(global("Object")&&["keys","values","entries"].includes(method))return listLength(node.arguments[0],scope,seen);
    if(global("Array")&&method==="from"){
      const source=node.arguments[0];
      if(source?.type==="ObjectExpression"){
        const length=source.properties.find(property=>property.type==="ObjectProperty"&&!property.computed&&(property.key.name??property.key.value)==="length");
        return length?.value.type==="NumericLiteral"?length.value.value:null;
      }
      return listLength(source,scope,seen);
    }
    if(LENGTH_KEEPING.has(method))return listLength(object,scope,seen);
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

const groupSkip=group=>group.flags.includes("skip")?"skip":group.flags.includes("fixme")?"fixme":null;
const sameGroups=(first,second)=>first.length===second.length&&first.every((group,index)=>group===second[index]);

// Parses one spec file's source and returns its tests, the conditions that skip or mark them, its describe groups, the
// facts the counts need, and the problems that keep the script from seeing all of its tests. Nothing in the file runs.
// dir, the suite's folder, lets the script follow the file's imports of local modules; modules shares what it read of
// them between the files of one run.
export function specTests(source,file,{dir=null,modules=new Map()}={}){
  const ast=parseModule(source,file);
  const unit={declared:new Map(),from:dir?resolve(dir,file):null,modules},fileScope=newScope(null);
  declareImports(ast.program,fileScope,unit);
  declareStatements(ast.program.body,fileScope,unit,{vars:true});
  const tests=[],groups=[],conditions=[],problems=[],calls=new Map(),reported=new Set(),fileLevel={conditions:[],mode:null};
  const lineOf=node=>node.loc.start.line;

  function condition(chain,node,context){
    const args=node.arguments,always=!args.length,callback=isFunction(args[0]);
    const item={kind:chain[1],line:lineOf(node),scope:context.test?"test":context.hook?"hook":context.group?"describe":"file",
      when:always?"always":callback?"fixture callback":source.slice(args[0].start,args[0].end),reason:args[1]?titleText(args[1],source):""};
    conditions.push(item);
    (context.test?.conditions||context.group?.conditions||fileLevel.conditions).push(item);
  }

  // The describe path and the skip marks are set once the whole file is read, since a test in a helper takes them from
  // the helper's calls.
  function declare(chain,node,context){
    const args=node.arguments,body=args.find(isFunction);
    const test={file,line:lineOf(node),describe:null,title:titleText(args[0],source),kind:chain.length===1?"test":chain.slice(1).join("."),skipped:null,
      loops:context.loops.map(loop=>({line:loop.line,kind:loop.kind,passes:loop.passes})),conditional:context.conditional.length>0,
      helper:context.fn?.name||null,fn:context.fn,groups:context.describe,conditions:[]};
    tests.push(test);
    if(body)visitFunctionBody(body,{...context,test});
  }

  // A group's body is its first argument when that is a function (a group with no title), else its last.
  function describe(chain,node,context){
    const args=node.arguments,flags=chain.slice(2),titleless=typeOf(args[0],context.scope)==="function";
    const body=titleless?args[0]:args.length>=3?args[2]:args[1];
    const group={title:titleless?"":titleText(args[0],source),line:lineOf(node),flags,conditions:[],
      mode:flags.includes("serial")?"serial":flags.includes("parallel")?"parallel":null};
    groups.push(group);
    const inner={...context,describe:[...context.describe,group],group};
    if(isFunction(body))return visitFunctionBody(body,inner);
    // A group whose body is a function's name runs that function once, inside the group.
    if(body?.type==="Identifier"){const binding=lookup(context.scope,body.name);if(binding)recordCall(binding,node,inner)}
  }

  function playwrightCall(chain,node,context){
    const args=node.arguments,name=chain[1],inBody=Boolean(context.test||context.hook);
    if(chain.length===1||(chain.length===2&&name==="only")||(chain.length===3&&name==="fail"&&chain[2]==="only")){if(!inBody)return declare(chain,node,context)}
    else if(MODIFIERS.has(name)&&(chain.length===2||(chain.length===3&&chain[2]==="only"))){
      // Inside a test or a hook Playwright reads every such call as a condition on the running test.
      const reading=inBody||name==="slow"?"condition":modifierReading(args,context.scope);
      if(reading==="test")return declare(chain,node,context);
      if(reading==="unclear"){
        problems.push({line:lineOf(node),text:source.slice(node.start,node.end).replace(/\s+/g," ").slice(0,80)+" could declare a test or only mark the tests around it, and the file does not show which; for a test write its title as a string or its body as a function, and for a condition its reason as a string"});
        return;
      }
      if(chain.length===2)return condition(chain,node,context);
    }
    else if(name==="describe"&&chain.length===3&&chain[2]==="configure"){
      const mode=args[0]?.type==="ObjectExpression"?args[0].properties.find(property=>(property.key?.name??property.key?.value)==="mode"):null;
      if(mode?.value?.type==="StringLiteral"){if(context.group)context.group.mode=mode.value.value;else fileLevel.mode=mode.value.value}
      return;
    }
    else if(name==="describe"&&chain.slice(2).every(flag=>DESCRIBE_FLAGS.has(flag))){if(!inBody)return describe(chain,node,context)}
    else if(HOOKS.has(name)&&chain.length===2){const body=args.find(isFunction);if(body)visitFunctionBody(body,{...context,hook:true});return}
    visit(node.callee,{...context,naming:null,argument:false});
    for(const arg of args)visit(arg,{...context,naming:null,argument:true});
  }

  // A call of a helper outside test bodies, with what the tests the helper declares take from where it is called: the
  // passes of the loops around the call, the function the call sits in and the describe groups around it.
  function recordCall(binding,node,context){
    if(context.test||context.hook)return;
    if(!calls.has(binding))calls.set(binding,[]);
    calls.get(binding).push({line:lineOf(node),loops:context.loops.map(loop=>loop.passes),fn:context.fn,groups:context.describe});
  }

  // test called on a module imported whole (or by its default export) that the script cannot follow to Playwright's test,
  // in the shape of a declaration (fixtures.test(title, body), fixtures.test.describe(...)): the import, or null.
  function unfollowedTest(callee,args,scope){
    const chain=[];let node=callee;
    while(node&&(node.type==="MemberExpression"||node.type==="OptionalMemberExpression")&&!node.computed){chain.unshift(node.property.name);node=node.object}
    if(node?.type!=="Identifier"||chain[0]!=="test"||(chain.length===1&&args.length<2))return null;
    const binding=lookup(scope,node.name);
    return binding?.kind==="import"&&(binding.imported==="*"||binding.imported==="default")&&!importedModule(binding).playwright?binding:null;
  }

  // Visits a function's body in a scope of its own: its parameters, its name when it is a named function expression, its
  // var declarations and what its body declares.
  function visitFunctionBody(fn,context){
    const scope=newScope(context.scope);
    if(fn.type==="FunctionExpression"&&fn.id)bind(scope,fn.id.name,{kind:"function",init:fn});
    for(const param of fn.params)for(const name of patternNames(param))bind(scope,name,{kind:"param"});
    const inner={...context,scope,naming:null,argument:false};
    if(fn.body.type!=="BlockStatement")return visit(fn.body,inner);
    declareStatements(fn.body.body,scope,unit,{vars:true});
    for(const statement of fn.body.body)visit(statement,inner);
  }

  function visit(node,context){
    if(!node||typeof node.type!=="string")return;
    switch(node.type){
      case "ImportDeclaration":case "ExportAllDeclaration":case "TSInterfaceDeclaration":case "TSTypeAliasDeclaration":case "TSDeclareFunction":return;
      case "ExportNamedDeclaration":if(node.source)return;break;
      case "Identifier":
        // A helper used other than by calling it (passed on, kept or exported) may run anywhere, any number of times.
        if(!context.test&&!context.hook){const binding=lookup(context.scope,node.name);if(binding&&holdsFunction(binding))binding.escapes=true}
        return;
      case "MemberExpression":case "OptionalMemberExpression":
        visit(node.object,context);
        if(node.computed)visit(node.property,context);
        return;
      case "ObjectProperty":case "ClassProperty":case "ClassPrivateProperty":case "ClassAccessorProperty":
        if(node.computed)visit(node.key,{...context,naming:null,argument:false});
        visit(node.value,{...context,naming:null,argument:false});
        return;
      case "CallExpression":case "OptionalCallExpression":{
        const chain=testChain(node.callee,context.scope);
        if(chain)return playwrightCall(chain,node,context);
        const callee=node.callee,method=callee.type==="MemberExpression"&&!callee.computed?callee.property.name:null,callback=node.arguments.find(isFunction);
        const head={...context,naming:null,argument:false},passed={...context,naming:null,argument:true};
        if(method&&ITERATING.has(method)&&callback){
          visit(callee.object,head);
          for(const arg of node.arguments)if(arg!==callback)visit(arg,passed);
          const passes=LENGTH_KEEPING.has(method)?listLength(callee.object,context.scope):null;
          return visitFunctionBody(callback,{...context,loops:[...context.loops,{line:lineOf(node),kind:"."+method+"()",passes}]});
        }
        if(callee.type==="Identifier"){const binding=lookup(context.scope,callee.name);if(binding)recordCall(binding,node,context)}
        // A function called where it is written runs there, as a callback does.
        else visit(callee,isFunction(callee)?passed:head);
        const unfollowed=!context.test&&!context.hook?unfollowedTest(callee,node.arguments,context.scope):null;
        if(unfollowed&&!reported.has(unfollowed)){
          reported.add(unfollowed);
          problems.push({line:lineOf(node),text:"the script cannot follow "+unfollowed.name+".test, from \""+unfollowed.source+"\" imported whole, to Playwright's test: "+(importedModule(unfollowed).why||notExported)});
        }
        for(const arg of node.arguments)visit(arg,passed);
        return;
      }
      case "BlockStatement":case "StaticBlock":{
        const scope=newScope(context.scope);
        declareStatements(node.body,scope,unit);
        for(const statement of node.body)visit(statement,{...context,scope});
        return;
      }
      case "SwitchStatement":{
        visit(node.discriminant,context);
        const scope=newScope(context.scope),inner={...context,scope};
        declareStatements(node.cases.flatMap(item=>item.consequent),scope,unit);
        for(const item of node.cases){visit(item.test,inner);for(const statement of item.consequent)visit(statement,inner)}
        return;
      }
      case "CatchClause":{
        const scope=newScope(context.scope);
        for(const name of patternNames(node.param))bind(scope,name,{kind:"catch"});
        return visit(node.body,{...context,scope});
      }
      case "ForOfStatement":case "ForInStatement":{
        visit(node.right,context);
        const scope=newScope(context.scope);
        if(node.left.type==="VariableDeclaration")for(const item of node.left.declarations)for(const name of patternNames(item.id))bind(scope,name,{kind:"loop"});
        const loop={line:lineOf(node),kind:node.type==="ForOfStatement"?"for...of":"for...in",passes:listLength(node.right,context.scope)};
        return visit(node.body,{...context,scope,loops:[...context.loops,loop]});
      }
      case "ForStatement":{
        const scope=newScope(context.scope),head={...context,scope};
        if(node.init?.type==="VariableDeclaration"&&node.init.kind!=="var")declareVariables(node.init,scope,unit);
        for(const part of [node.init,node.test,node.update])visit(part,head);
        return visit(node.body,{...head,loops:[...context.loops,{line:lineOf(node),kind:"for",passes:countedLoop(node)}]});
      }
      case "WhileStatement":case "DoWhileStatement":
        visit(node.test,context);
        return visit(node.body,{...context,loops:[...context.loops,{line:lineOf(node),kind:node.type==="WhileStatement"?"while":"do...while",passes:null}]});
      case "IfStatement":case "ConditionalExpression":
        visit(node.test,context);
        for(const branch of [node.consequent,node.alternate])visit(branch,{...context,conditional:[...context.conditional,lineOf(node)]});
        return;
      case "LogicalExpression":
        visit(node.left,context);visit(node.right,{...context,conditional:[...context.conditional,lineOf(node)]});
        return;
      case "VariableDeclarator":
        visit(node.init,{...context,naming:unit.declared.get(node)||null,argument:false});
        return;
      case "FunctionDeclaration":case "FunctionExpression":case "ArrowFunctionExpression":case "ObjectMethod":case "ClassMethod":case "ClassPrivateMethod":{
        if(context.test||context.hook)return visitFunctionBody(node,context);
        // A function the walk did not enter as a describe, test, hook or loop body: its tests belong to whoever runs it.
        // A helper (a function declaration, or a function a variable holds) runs once per call, under the describe groups
        // around the call; a function passed to another call runs where it is written, an unknown number of times; any
        // other function (an object's method, say) may run anywhere.
        const binding=node.type==="FunctionDeclaration"?unit.declared.get(node)||null:context.naming;
        const kind=binding?"helper":context.argument?"callback":"detached";
        const fn={kind,binding,name:binding?binding.name:(kind==="callback"?"a callback":"a function")+" at line "+lineOf(node),parent:context.fn};
        return visitFunctionBody(node,{...context,fn,loops:[],conditional:[],...(kind==="callback"?{}:{describe:[]})});
      }
    }
    for(const child of children(node))visit(child,{...context,naming:null,argument:false});
  }

  const start={scope:fileScope,describe:[],group:null,loops:[],conditional:[],fn:null,test:null,hook:false,naming:null,argument:false};
  for(const statement of ast.program.body)visit(statement,start);

  // Where a function's body runs: one list of the describe groups around it per call of the function, through the helpers
  // that make the calls, or null when that cannot be told (a function that may run anywhere, a helper used other than by
  // calls, or one that calls itself). A callback runs where it is written, inside the function around it.
  const baseOf=fn=>{while(fn?.kind==="callback")fn=fn.parent;return fn||null};
  const groupsOf=(fn,seen=new Set())=>{
    if(!fn)return [[]];
    if(fn.kind!=="helper"||fn.binding.escapes||seen.has(fn.binding))return null;
    const lists=[];
    for(const call of calls.get(fn.binding)||[]){
      const outer=groupsOf(baseOf(call.fn),new Set([...seen,fn.binding]));
      if(!outer)return null;
      for(const list of outer)lists.push([...list,...call.groups]);
    }
    return lists;
  };
  // How many times a function's body runs: once for the file's own top, and for a helper once per call outside test
  // bodies times the passes of the loops around the call; null when that cannot be told.
  const runsOf=(fn,seen=new Set())=>{
    if(!fn)return 1;
    if(fn.kind!=="helper"||fn.binding.escapes||seen.has(fn.binding))return null;
    let total=0;
    for(const call of calls.get(fn.binding)||[]){
      const outer=runsOf(call.fn,new Set([...seen,fn.binding]));
      if(outer==null||call.loops.some(passes=>passes==null))return null;
      total+=call.loops.reduce((product,passes)=>product*passes,1)*outer;
    }
    return total;
  };
  for(const test of tests){
    // A test's describe path is known when every call of the helper it sits in has the same groups around it.
    const lists=groupsOf(baseOf(test.fn)),known=Boolean(lists)&&lists.every(list=>sameGroups(list,lists[0]));
    const path=[...(known&&lists.length?lists[0]:[]),...test.groups];
    const inner=test.loops.some(loop=>loop.passes==null)?null:test.loops.reduce((product,loop)=>product*loop.passes,1),outer=runsOf(test.fn);
    test.describe=path.filter(group=>group.title!=="").map(group=>group.title);
    test.skipped=/skip|fixme/.test(test.kind)?test.kind.replace(".only",""):path.map(groupSkip).findLast(Boolean)||null;
    test.runs=inner==null||outer==null?null:inner*outer;
    test.parameterised=test.loops.length>0||Boolean(test.helper)||/\$\{/.test(test.title)||test.describe.some(title=>/\$\{/.test(title));
    test.conditions=[...fileLevel.conditions,...path.flatMap(group=>group.conditions),...test.conditions].map(({kind,line,scope,when,reason})=>({kind,line,scope,when,reason}));
    test.pathKnown=known;
    delete test.groups;delete test.fn;
  }

  // An import of test that the script cannot follow to Playwright's test hides every test declared on it.
  for(const binding of fileScope.names.values()){
    if(binding.kind!=="import"||(binding.imported!=="test"&&binding.name!=="test")||isTestBinding(binding)||importedModule(binding).playwright)continue;
    const what=binding.imported==="default"?"the default export":binding.imported==="*"?"the whole module":binding.imported;
    problems.push({line:binding.line,text:"the script cannot follow "+what+", imported from \""+binding.source+"\", to Playwright's test: "+(importedModule(binding).why||notExported)});
  }
  return {file,tests,groups:groups.map(({title,line,flags,mode})=>({title,line,flags,mode})),conditions,mode:fileLevel.mode,
    problems:problems.sort((first,second)=>first.line-second.line).map(item=>"line "+item.line+": "+item.text)};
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
  const modules=new Map();
  return specFiles(dir).map(file=>{
    let parsed;
    try{parsed=specTests(readFileSync(join(dir,file),"utf8"),file,{dir,modules})}
    catch(error){throw new Error(file+" cannot be parsed: "+(error?.message||error))}
    // A spec file in which the script finds no test most likely gets its tests in a way the script does not follow.
    if(!parsed.tests.length&&!parsed.problems.length)parsed.problems.push("the script finds no test in it");
    return parsed;
  });
}

// A helper module (a script in the suite's folder that is not a spec file) that declares tests adds them to every spec
// that calls it, which this script does not follow, so such a module is reported instead of being left uncounted.
export function testsOutsideSpecs(dir){
  const found=[],modules=new Map();
  for(const file of scriptFiles(dir,name=>/\.[cm]?[jt]sx?$/.test(name)&&!SPEC_FILE.test(name))){
    let parsed;
    try{parsed=specTests(readFileSync(join(dir,file),"utf8"),file,{dir,modules})}catch{continue}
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
    pathUnknown:all.filter(test=>test.pathKnown===false).length,uncountable:suite.filter(file=>file.problems?.length).length,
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
// (testsOutsideSpecs), which the ledger cannot cite and the check therefore refuses. A spec file whose tests the script
// cannot all see (uncountable) fails the check too, whatever the ledger cites, since a test it cannot see no row can cite.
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
  const uncountable=suite.filter(file=>file.problems?.length).map(file=>({file:file.file,problems:file.problems}));
  return {rows,uncited,missing,problems,twice,uncountable,ok:!uncited.length&&!missing.length&&!problems.length&&!uncountable.length};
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
  lines.push("Classic e2e suite "+dir+", parsed without running: "+counts.files+" files, "+counts.declared+" tests declared, "+counts.inRun+plus+" in a run."
    +(counts.uncountable?" "+counts.uncountable+" spec file"+(counts.uncountable>1?"s cannot":" cannot")+" be counted in full, as listed at the end.":""));
  lines.push("");
  lines.push("declared  in a run  file");
  for(const file of suite){
    const runs=file.tests.reduce((total,test)=>total+(test.runs??1),0),unknown=file.tests.some(test=>test.runs==null);
    lines.push(pad(file.tests.length,8)+pad(runs+(unknown?"+":""),10)+"  "+file.file+(file.problems?.length?" (cannot be counted)":""));
  }
  lines.push(pad(counts.declared,8)+pad(counts.inRun+plus,10)+"  total");
  lines.push("");
  lines.push("How each kind was counted. A declared test is one call that declares a test (test(), test.only(), or");
  lines.push("test.skip/fixme/fail(title, body), the body written out or named), which is what the ledger cites; a test in a run");
  lines.push("is what Playwright makes of it. Tests are found on Playwright's test however a spec gets it: from @playwright/test or");
  lines.push("playwright/test under any name or as the default export, or from a local module that exports it or a test made from it.");
  const rule=(number,text)=>lines.push(pad(number,6)+"  "+text),more=text=>lines.push("        "+text);
  rule(counts.plain,"declared outside any loop or helper function: one test each, declared and in a run.");
  rule(counts.looped,"declared inside a loop (for...of, for...in, for, while, or a forEach/map/flatMap callback): one declared test");
  more("each, its title as written, with ${...} for the parts each pass fills in. In a run they make "+counts.loopedRuns+(counts.loopedUnknown?"+":"")+" tests,");
  more("one per pass, the passes counted from the list the loop walks when the file writes it out.");
  if(counts.loopedUnknown)more(counts.loopedUnknown+" whose list is built at run time count as 1, shown with a +.");
  rule(counts.inHelper,"declared inside a helper function: one declared test each, under the describe groups around the helper's calls.");
  more("In a run they make "+counts.inHelperRuns+(counts.inHelperUnknown?"+":"")+" tests, one per call of the helper outside test bodies, times the passes of the");
  more("loops around the call.");
  if(counts.inHelperUnknown)more(counts.inHelperUnknown+" in a callback whose calls cannot be counted count as 1, shown with a +.");
  if(counts.pathUnknown)more(counts.pathUnknown+" have no known describe path: their helper is called from different groups or may run anywhere.");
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
  for(const file of suite)for(const problem of file.problems||[])lines.push("Cannot be counted: "+file.file+": "+problem+".");
  return lines.join("\n");
}

function listReport(suite){
  const lines=[];
  for(const file of suite)for(const test of file.tests){
    const marks=[test.runs!==1?"x"+(test.runs??"?"):"",test.kind!=="test"?test.kind:"",test.skipped&&test.kind==="test"?"in a "+test.skipped+" group":"",
      test.conditional?"conditional":"",test.helper?"in "+test.helper:"",test.pathKnown===false?"describe path unknown":"",
      ...test.conditions.map(item=>item.kind+" when "+item.when)].filter(Boolean);
    lines.push(file.file+":"+test.line+"  "+(marks.length?"["+marks.join("; ")+"] ":"")+testPath(test));
  }
  for(const file of suite)for(const problem of file.problems||[])lines.push(file.file+"  [cannot be counted] "+problem);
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
  if(result.uncountable.length){
    lines.push("","Spec files the script cannot count in full ("+result.uncountable.length+"):");
    for(const item of result.uncountable)for(const problem of item.problems)lines.push("  "+item.file+": "+problem);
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
