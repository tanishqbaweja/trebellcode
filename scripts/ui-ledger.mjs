// Lists the tests that pin the classic UI by parsing them, without running them, and checks the carry-over ledger
// (docs/ui-spec/ledger.md), the list of the classic UI's behaviours the new UI has to carry over, against them: every test
// must be cited by a ledger row, every citation must name a test that exists, and a row for a behaviour no test pins must
// name the file:line it comes from, inside that file. Two suites are read: the classic UI's Playwright suite (ui/e2e) and
// the unit tests that import a module of ui/src (tests/*.test.mjs, run by Node's test runner).
//
//   node scripts/ui-ledger.mjs            counts per file and in total, and how each kind of declaration was counted
//   node scripts/ui-ledger.mjs --list     every test: file:line, its kind, its describe path and title, and for a unit test
//                                         the ui/src modules its file imports
//   node scripts/ui-ledger.mjs --json     everything above as JSON
//   node scripts/ui-ledger.mjs --check    tests no ledger row cites, citations that name no test, rows that name no source,
//                                         sources that name no line of a file, spec items that are no heading of a chapter
//                                         and new tests that do not exist; exit code 1 if any
//   node scripts/ui-ledger.mjs --carried M1,M2    the keep rows of those milestones that name no spec item or no new test,
//                                         or one that does not hold; exit code 1 if any. It can go with --check.
//   --dir <folder> reads another e2e suite, --root <folder> the unit tests of another repository (its tests/*.test.mjs that
//   import its ui/src), and --ledger <file> another ledger. A run that names --dir or --root reads only the suites it
//   names, and one that names neither reads both of this repository's (the unit test uses them on fixtures). The file:line
//   sources of rows no test pins, the spec's chapters and the new tests are read in the repository --root names, or else in
//   this one.
// A test file whose tests the script cannot all see is named by every report, and --check fails on it, so that the check
// never passes on a suite it has not read in full: a file whose test comes from a module the script cannot follow to the
// suite's test runner, a file that uses that test other than by calling it or one of its members by name (passed to a
// function, kept, returned or picked by a computed key), a spec file with a test.skip, test.fixme or test.fail call it
// cannot read as a test or as a condition, a unit test that declares a subtest, a unit test file whose import() of a
// computed name may reach ui/src (one whose name holds ui/src, and in a file that imports no module of ui/src by a path
// written out any of them), and a file in which it finds no test.
// Exit code 2 means the arguments, a test file or the ledger could not be read.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

const root=fileURLToPath(new URL("..",import.meta.url));
// Playwright's default testMatch, which ui/playwright.config.mjs keeps: a file under testDir named *.spec.* or *.test.*.
export const SPEC_FILE=/\.(spec|test)\.[cm]?[jt]sx?$/;
// The files package.json's test script gives Node's test runner, tests/*.test.mjs: the files of tests/ itself, not of its
// subfolders, which hold fixtures.
export const UNIT_FILE=/\.test\.mjs$/;
// The test runners of the two suites. For each: how the problems name its test and its module, the modules a file imports
// it from, the exports that declare a test (a module's default export included) and those that make a group, the members
// of the module imported whole that declare a test, and its hooks. Playwright's test module has two names: @playwright/test,
// and playwright/test, the module @playwright/test passes on from the playwright package. node:test's default export is its
// test, which carries the module's other exports as members (test.it, test.describe, test.before and so on).
const PLAYWRIGHT={name:"Playwright's test",module:"Playwright's test module",modules:new Set(["@playwright/test","playwright/test"]),
  tests:new Set(["test","default"]),groups:new Set(),members:new Set(["test"]),hooks:new Set(["beforeEach","afterEach","beforeAll","afterAll"]),
  notExported:"the module does not export it as Playwright's test or a test made from it with test.extend() or mergeTests()"};
const NODE_TEST={name:"node:test's test",module:"node:test",modules:new Set(["node:test"]),
  tests:new Set(["test","default","it"]),groups:new Set(["describe","suite"]),members:new Set(["test","it"]),hooks:new Set(["before","after","beforeEach","afterEach"]),
  notExported:"the module does not export node:test's test"};
// node:test's skip, todo and only always declare a test or a group: node:test has no form of them that only marks others.
const NODE_MODIFIERS=new Set(["skip","todo","only"]);
// A callback given to one of these array methods runs for the list's items, so a test declared in it is parameterised.
const ITERATING=new Set(["forEach","map","flatMap","filter","some","every","find","reduce"]);
// forEach, map and flatMap run their callback once per item, and entries, keys and values give as many items as the
// list they are called on, so the list's length is what they count; the other methods above may stop early.
const LENGTH_KEEPING=new Set(["forEach","map","flatMap","entries","keys","values"]);
const MODIFIERS=new Set(["skip","fixme","fail","slow"]);
const DESCRIBE_FLAGS=new Set(["serial","parallel","only","skip","fixme"]);
const FUNCTIONS=new Set(["FunctionDeclaration","FunctionExpression","ArrowFunctionExpression","ObjectMethod","ClassMethod","ClassPrivateMethod"]);
const isFunction=node=>Boolean(node)&&(node.type==="ArrowFunctionExpression"||node.type==="FunctionExpression");
// A function's own members that call it, or make a function that does, with arguments the script does not read.
const INDIRECT_CALLS=new Set(["call","apply","bind"]);
const WRAPPERS=new Set(["TSAsExpression","TSSatisfiesExpression","TSNonNullExpression","ParenthesizedExpression"]);

// The name a member chain starts from, test in test.describe.serial, or null when a member is computed or the chain
// starts from anything but a name.
function chainHead(node){
  while(node&&WRAPPERS.has(node.type))node=node.expression;
  while(node&&(node.type==="MemberExpression"||node.type==="OptionalMemberExpression")&&!node.computed)node=node.object;
  return node?.type==="Identifier"?node:null;
}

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
// following its imports, the modules already read in this run (modules) and the test runner of the suite (runner).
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

// What an import gives as far as the suite's test runner goes: the names its module exports as the runner's test or a test
// made from it (tests), whether it is the runner's own module (runner), and when the script cannot follow the import, why
// not (why). Playwright's module exports its test as test and as its default export; node:test exports its test as test,
// it and its default export, and its groups and hooks are read from the runner (testChain).
function importedModule(binding){
  if(binding.module)return binding.module;
  const {source,unit}=binding,runner=unit.runner;
  let module;
  if(runner.modules.has(source))module={tests:runner.tests,runner:true};
  else if(!/^(\.{1,2}(\/|$)|\/)/.test(source))module={tests:new Set(),why:"it is a package other than "+runner.module};
  else if(!unit.from)module={tests:new Set(),why:"the script was not told the spec file's folder"};
  else{
    const path=resolveModule(unit.from,source);
    module=path?moduleExports(path,unit.modules,runner):{tests:new Set(),why:"there is no such file"};
  }
  binding.module=module;
  return module;
}

// The names a local module exports as the runner's test or a test made from it, following the module's own imports and
// re-exports. Each module is read once per run; one that cannot be read or parsed exports none, and says why.
function moduleExports(path,modules,runner){
  if(modules.has(path))return modules.get(path)||{tests:new Set(),why:"the module imports itself back"};
  modules.set(path,null);
  const unit={declared:new Map(),from:path,modules,runner},scope=newScope(null),tests=new Set();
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

// What the members of a module imported whole or by its default export declare: on the runner's own module its test (test,
// and node:test's it), its groups (node:test's describe and suite) and node:test's hooks, since the default export is the
// test itself and carries every export as a member; on a local module imported whole the tests it exports. Any other name
// has none.
const NO_MEMBERS={tests:new Set(),groups:new Set(),hooks:new Set()};
function memberKinds(binding){
  if(binding?.kind!=="import"||(binding.imported!=="*"&&binding.imported!=="default"))return NO_MEMBERS;
  const module=importedModule(binding),runner=binding.unit.runner;
  if(module.runner)return {tests:runner.members,groups:runner.groups,hooks:runner===NODE_TEST?runner.hooks:new Set()};
  return binding.imported==="*"?{tests:module.tests,groups:new Set(),hooks:new Set()}:NO_MEMBERS;
}
const testMembers=binding=>memberKinds(binding).tests;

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
      return binding?.kind==="import"&&binding.unit.runner===PLAYWRIGHT&&PLAYWRIGHT.modules.has(binding.source)&&binding.imported==="mergeTests";
    }
    case "TSAsExpression":case "TSSatisfiesExpression":case "TSNonNullExpression":case "ParenthesizedExpression":return isTestValue(node.expression,scope);
  }
  return false;
}

// The member chain of a call's callee, for example test.describe.serial(...) gives ["test","describe","serial"], or null
// when the callee does not start at the runner's test. A node:test group, describe.skip(...) say, gives
// ["test","describe","skip"], as Playwright's test.describe.skip(...) does, and a node:test hook imported by its name,
// after(...) say, gives ["test","after"], as test.after(...) does.
function testChain(callee,scope){
  const chain=[];let node=callee;
  while(node&&(node.type==="MemberExpression"||node.type==="OptionalMemberExpression")&&!node.computed){chain.unshift(node.property.name);node=node.object}
  if(node?.type!=="Identifier")return null;
  const binding=lookup(scope,node.name),members=memberKinds(binding);
  if(chain.length&&members.tests.has(chain[0]))return ["test",...chain.slice(1)];
  if(chain.length&&members.groups.has(chain[0]))return ["test","describe",...chain.slice(1)];
  if(chain.length&&members.hooks.has(chain[0]))return ["test",...chain];
  if(binding?.kind==="import"&&importedModule(binding).runner){
    const runner=binding.unit.runner;
    if(runner.groups.has(binding.imported))return ["test","describe",...chain];
    if(runner===NODE_TEST&&runner.hooks.has(binding.imported))return ["test",binding.imported,...chain];
  }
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

const groupSkip=group=>["skip","fixme","todo"].find(flag=>group.flags.includes(flag))||null;
const sameGroups=(first,second)=>first.length===second.length&&first.every((group,index)=>group===second[index]);

// Parses one test file's source and returns its tests, the conditions that skip or mark them, its describe groups, the
// facts the counts need, and the problems that keep the script from seeing all of its tests. Nothing in the file runs.
// dir, the folder file is named from, lets the script follow the file's imports of local modules; modules shares what it
// read of them between the files of one run; runner is the suite's test runner, Playwright's by default.
export function specTests(source,file,{dir=null,modules=new Map(),runner=PLAYWRIGHT}={}){
  const ast=parseModule(source,file);
  const unit={declared:new Map(),from:dir?resolve(dir,file):null,modules,runner},fileScope=newScope(null);
  declareImports(ast.program,fileScope,unit);
  declareStatements(ast.program.body,fileScope,unit,{vars:true});
  const tests=[],groups=[],conditions=[],problems=[],calls=new Map(),reported=new Set(),fileLevel={conditions:[],mode:null};
  const lineOf=node=>node.loc.start.line,nodeTest=runner===NODE_TEST;
  const callText=call=>source.slice(call.start,call.end).replace(/\s+/g," ").slice(0,80);

  // The script reads the runner's test, or a module or name whose members include it, where it is called or one of its
  // members is called by name, and follows a name declared to hold it and a mergeTests() that takes it. Any other use
  // (passed to a function, kept, returned or picked by a computed key) may declare tests the script cannot see, so it is
  // reported instead. read holds the uses of the name that the script reads.
  const read=new WeakSet(),reportedUses=new Set();
  const carriesTest=binding=>Boolean(binding)&&(isTestBinding(binding)||memberKinds(binding).tests.size>0);
  const readHere=node=>{const head=chainHead(node);if(head)read.add(head)};
  function usedOtherwise(node){
    const key=lineOf(node)+" "+node.name;
    if(reportedUses.has(key))return;
    reportedUses.add(key);
    problems.push({line:lineOf(node),text:node.name+" is used other than by calling it or one of its members by name (passed on, kept, returned or picked by a computed key), so the script cannot see a test declared through that use; declare each test by calling "+node.name+" or one of its members by name"});
  }

  function condition(chain,node,context){
    const args=node.arguments,always=!args.length,callback=isFunction(args[0]);
    const item={kind:chain[1],line:lineOf(node),scope:context.test?"test":context.hook?"hook":context.group?"describe":"file",
      when:always?"always":callback?"fixture callback":source.slice(args[0].start,args[0].end),reason:args[1]?titleText(args[1],source):""};
    conditions.push(item);
    (context.test?.conditions||context.group?.conditions||fileLevel.conditions).push(item);
  }

  // node:test lets a test or group leave its title out, test(body) or test(options, body), and then names it by its body's
  // function name, or <anonymous>. scope is where the call sits, so that a body held in a variable is found there.
  const untitled=(args,scope)=>nodeTest&&(typeOf(args[0],scope)==="function"||args[0]?.type==="ObjectExpression");
  const bodyName=body=>(isFunction(body)?body.id?.name:body?.type==="Identifier"?body.name:null)||"<anonymous>";
  const testTitle=(args,scope)=>untitled(args,scope)?bodyName(args.find(isFunction)||args.find(arg=>arg?.type==="Identifier")):titleText(args[0],source);

  // node:test's options skip and todo mark the test or group they are given to: always when true or a reason, else when
  // the expression holds as the file runs. false or an empty reason marks nothing.
  function optionConditions(args,place,target){
    const options=args.find(arg=>arg?.type==="ObjectExpression");
    for(const property of options?.properties||[]){
      const key=property.type==="ObjectProperty"&&!property.computed?property.key.name??property.key.value:null,value=property.value;
      if((key!=="skip"&&key!=="todo")||((value.type==="BooleanLiteral"||value.type==="StringLiteral")&&!value.value))continue;
      const item={kind:key,line:lineOf(property),scope:place,when:value.type==="BooleanLiteral"||value.type==="StringLiteral"?"always":source.slice(value.start,value.end),
        reason:value.type==="StringLiteral"?value.value:""};
      conditions.push(item);target.push(item);
    }
  }

  // The describe path and the skip marks are set once the whole file is read, since a test in a helper takes them from
  // the helper's calls.
  function declare(chain,call,context){
    const args=call.arguments,body=args.find(isFunction);
    const test={file,line:lineOf(call),describe:null,title:testTitle(args,context.scope),kind:chain.length===1?"test":chain.slice(1).join("."),skipped:null,
      loops:context.loops.map(loop=>({line:loop.line,kind:loop.kind,passes:loop.passes})),conditional:context.conditional.length>0,
      helper:context.fn?.name||null,fn:context.fn,groups:context.describe,conditions:[]};
    tests.push(test);
    if(nodeTest)optionConditions(args,"test",test.conditions);
    if(body)visitFunctionBody(body,{...context,test},{testContext:nodeTest});
  }

  // A node:test test or group declared while a test or hook runs is a subtest of the running test, which the script does
  // not count, so it says so rather than leave the subtest out unseen.
  function subtest(call){
    problems.push({line:lineOf(call),text:callText(call)+" declares a subtest, which the script does not count; declare the test at the top of the file or in a describe group"});
  }

  // A call on a node:test test's context, the first argument of its body: t.skip() and t.todo() mark the running test,
  // always or when a condition inside its body holds, and t.test() declares a subtest. Returns whether it was such a call.
  function contextCall(method,call,context,owner){
    if(method==="test"){subtest(call);return true}
    if((method!=="skip"&&method!=="todo")||!context.test)return false;
    const item={kind:method,line:lineOf(call),scope:"test",when:context.conditional.length>owner.depth?"a condition in its body":"always",
      reason:call.arguments[0]?titleText(call.arguments[0],source):""};
    conditions.push(item);context.test.conditions.push(item);
    return true;
  }

  // A Playwright group's body is its first argument when that is a function (a group with no title), else its last; a
  // node:test group's is its function argument, and one with no title takes its body's name, as a test does.
  function describe(chain,call,context){
    const args=call.arguments,flags=chain.slice(2),titleless=nodeTest?untitled(args,context.scope):typeOf(args[0],context.scope)==="function";
    const body=nodeTest?args.find(isFunction)||args.findLast(arg=>arg?.type==="Identifier"):titleless?args[0]:args.length>=3?args[2]:args[1];
    const group={title:titleless?(nodeTest?bodyName(body):""):titleText(args[0],source),line:lineOf(call),flags,conditions:[],
      mode:flags.includes("serial")?"serial":flags.includes("parallel")?"parallel":null};
    groups.push(group);
    if(nodeTest)optionConditions(args,"describe",group.conditions);
    const inner={...context,describe:[...context.describe,group],group};
    if(isFunction(body))return visitFunctionBody(body,inner);
    // A group whose body is a function's name runs that function once, inside the group.
    if(body?.type==="Identifier"){const binding=lookup(context.scope,body.name);if(binding)recordCall(binding,call,inner)}
  }

  function playwrightCall(chain,node,context){
    const args=node.arguments,name=chain[1],inBody=Boolean(context.test||context.hook);
    if(chain.length===1||(chain.length===2&&name==="only")||(chain.length===3&&name==="fail"&&chain[2]==="only")){if(!inBody)return declare(chain,node,context)}
    else if(MODIFIERS.has(name)&&(chain.length===2||(chain.length===3&&chain[2]==="only"))){
      // Inside a test or a hook Playwright reads every such call as a condition on the running test.
      const reading=inBody||name==="slow"?"condition":modifierReading(args,context.scope);
      if(reading==="test")return declare(chain,node,context);
      if(reading==="unclear"){
        problems.push({line:lineOf(node),text:callText(node)+" could declare a test or only mark the tests around it, and the file does not show which; for a test write its title as a string or its body as a function, and for a condition its reason as a string"});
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
    else if(runner.hooks.has(name)&&chain.length===2){const body=args.find(isFunction);if(body)visitFunctionBody(body,{...context,hook:true});return}
    visit(node.callee,{...context,naming:null,argument:false});
    for(const arg of args)visit(arg,{...context,naming:null,argument:true});
  }

  // node:test's declarations: test() and it(), also as .skip, .todo and .only, and describe() and suite() groups with the
  // same; each always declares, and inside a running test or hook it declares a subtest. The hooks' bodies run as hooks.
  function nodeTestCall(chain,call,context){
    const args=call.arguments,name=chain[1],inBody=Boolean(context.test||context.hook);
    if(chain.length===1||(chain.length===2&&NODE_MODIFIERS.has(name)))return inBody?subtest(call):declare(chain,call,context);
    if(name==="describe"&&chain.slice(2).every(flag=>NODE_MODIFIERS.has(flag)))return inBody?subtest(call):describe(chain,call,context);
    if(runner.hooks.has(name)&&chain.length===2){const body=args.find(isFunction);if(body)visitFunctionBody(body,{...context,hook:true});return}
    visit(call.callee,{...context,naming:null,argument:false});
    for(const arg of args)visit(arg,{...context,naming:null,argument:true});
  }

  // A call of a helper outside test bodies, with what the tests the helper declares take from where it is called: the
  // passes of the loops around the call, the function the call sits in and the describe groups around it.
  function recordCall(binding,node,context){
    if(context.test||context.hook)return;
    if(!calls.has(binding))calls.set(binding,[]);
    calls.get(binding).push({line:lineOf(node),loops:context.loops.map(loop=>loop.passes),fn:context.fn,groups:context.describe});
  }

  // The runner's test called on a module imported whole (or by its default export) that the script cannot follow to that
  // test, in the shape of a declaration (fixtures.test(title, body), fixtures.test.describe(...)): the import and the
  // member called, or null.
  function unfollowedTest(callee,args,scope){
    const chain=[];let node=callee;
    while(node&&(node.type==="MemberExpression"||node.type==="OptionalMemberExpression")&&!node.computed){chain.unshift(node.property.name);node=node.object}
    if(node?.type!=="Identifier"||!runner.members.has(chain[0])||(chain.length===1&&args.length<2))return null;
    const binding=lookup(scope,node.name);
    return binding?.kind==="import"&&(binding.imported==="*"||binding.imported==="default")&&!importedModule(binding).runner?{binding,member:chain[0]}:null;
  }

  // Visits a function's body in a scope of its own: its parameters, its name when it is a named function expression, its
  // var declarations and what its body declares. node:test passes a test its context as the first argument (testContext),
  // whose calls mark the test or declare subtests; depth is how many conditions are around the body, so that a call under
  // one more is known to be conditional.
  function visitFunctionBody(fn,context,{testContext=false}={}){
    const scope=newScope(context.scope);
    if(fn.type==="FunctionExpression"&&fn.id)bind(scope,fn.id.name,{kind:"function",init:fn});
    fn.params.forEach((param,index)=>{
      for(const name of patternNames(param)){
        const binding=bind(scope,name,{kind:"param"});
        if(testContext&&index===0&&param.type==="Identifier")Object.assign(binding,{testContext:true,depth:context.conditional.length});
      }
    });
    const inner={...context,scope,naming:null,argument:false};
    // A parameter's default value runs when the function is called without it, in the function's own scope.
    const defaults=pattern=>{
      if(pattern?.type==="AssignmentPattern"){visit(pattern.right,inner);defaults(pattern.left)}
      else if(pattern?.type==="ObjectPattern")for(const property of pattern.properties){if(property.type==="ObjectProperty"&&property.computed)visit(property.key,inner);defaults(property.type==="RestElement"?property.argument:property.value)}
      else if(pattern?.type==="ArrayPattern")for(const element of pattern.elements)defaults(element);
      else if(pattern?.type==="RestElement"||pattern?.type==="TSParameterProperty")defaults(pattern.argument||pattern.parameter);
    };
    for(const param of fn.params)defaults(param);
    if(fn.body.type!=="BlockStatement")return visit(fn.body,inner);
    declareStatements(fn.body.body,scope,unit,{vars:true});
    for(const statement of fn.body.body)visit(statement,inner);
  }

  function visit(node,context){
    if(!node||typeof node.type!=="string")return;
    switch(node.type){
      case "ImportDeclaration":case "ExportAllDeclaration":case "TSInterfaceDeclaration":case "TSTypeAliasDeclaration":case "TSDeclareFunction":return;
      case "ExportNamedDeclaration":if(node.source)return;break;
      case "Identifier":{
        const binding=lookup(context.scope,node.name);
        // A helper used other than by calling it (passed on, kept or exported) may run anywhere, any number of times.
        if(!context.test&&!context.hook&&binding&&holdsFunction(binding))binding.escapes=true;
        if(!read.has(node)&&carriesTest(binding))usedOtherwise(node);
        return;
      }
      case "MemberExpression":case "OptionalMemberExpression":
        visit(node.object,context);
        if(node.computed)visit(node.property,context);
        return;
      case "ObjectProperty":case "ClassProperty":case "ClassPrivateProperty":case "ClassAccessorProperty":
        if(node.computed)visit(node.key,{...context,naming:null,argument:false});
        visit(node.value,{...context,naming:null,argument:false});
        return;
      case "CallExpression":case "OptionalCallExpression":{
        readHere(node.callee);
        const chain=testChain(node.callee,context.scope);
        if(chain){
          const indirect=chain.slice(1).find(member=>INDIRECT_CALLS.has(member)),name=chainHead(node.callee).name;
          if(indirect)problems.push({line:lineOf(node),text:callText(node)+" calls "+name+" through "+indirect+", so the script cannot see a test declared through it; declare each test by calling "+name+" or one of its members by name"});
          return nodeTest?nodeTestCall(chain,node,context):playwrightCall(chain,node,context);
        }
        // A mergeTests() of tests makes a test the script follows, so the tests it takes are read there.
        if(isTestValue(node,context.scope))for(const arg of node.arguments)readHere(arg);
        const callee=node.callee,method=callee.type==="MemberExpression"&&!callee.computed?callee.property.name:null,callback=node.arguments.find(isFunction);
        const head={...context,naming:null,argument:false},passed={...context,naming:null,argument:true};
        const owner=method&&callee.object.type==="Identifier"?lookup(context.scope,callee.object.name):null;
        if(owner?.testContext&&contextCall(method,node,context,owner))return;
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
        if(unfollowed&&!reported.has(unfollowed.binding)){
          const {binding,member}=unfollowed;
          reported.add(binding);
          problems.push({line:lineOf(node),text:"the script cannot follow "+binding.name+"."+member+", from \""+binding.source+"\" imported whole, to "+runner.name+": "+(importedModule(binding).why||runner.notExported)});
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
        // A name declared to hold the runner's test is followed to it, so the test is read there.
        if(node.id.type==="Identifier"&&isTestValue(node.init,context.scope))readHere(node.init);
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
    test.skipped=/skip|fixme|todo/.test(test.kind)?test.kind.replace(".only",""):path.map(groupSkip).findLast(Boolean)||null;
    test.runs=inner==null||outer==null?null:inner*outer;
    test.parameterised=test.loops.length>0||Boolean(test.helper)||/\$\{/.test(test.title)||test.describe.some(title=>/\$\{/.test(title));
    test.conditions=[...fileLevel.conditions,...path.flatMap(group=>group.conditions),...test.conditions].map(({kind,line,scope,when,reason})=>({kind,line,scope,when,reason}));
    test.pathKnown=known;
    delete test.groups;delete test.fn;
  }

  // An import of test (or node:test's it) that the script cannot follow to the runner's test hides every test declared on it.
  for(const binding of fileScope.names.values()){
    if(binding.kind!=="import"||(!runner.members.has(binding.imported)&&!runner.members.has(binding.name))||isTestBinding(binding)||importedModule(binding).runner)continue;
    const what=binding.imported==="default"?"the default export":binding.imported==="*"?"the whole module":binding.imported;
    problems.push({line:binding.line,text:"the script cannot follow "+what+", imported from \""+binding.source+"\", to "+runner.name+": "+(importedModule(binding).why||runner.notExported)});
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

// The names an expression reads: its identifiers, apart from the names of members and of an object's keys.
function usedNames(node,names=new Set()){
  if(!node||typeof node.type!=="string")return names;
  if(node.type==="Identifier")names.add(node.name);
  else if(node.type==="MemberExpression"||node.type==="OptionalMemberExpression"){usedNames(node.object,names);if(node.computed)usedNames(node.property,names)}
  else if(node.type==="ObjectProperty"){if(node.computed)usedNames(node.key,names);usedNames(node.value,names)}
  else for(const child of children(node))usedNames(child,names);
  return names;
}

// An import() whose computed name holds ui/src, or the parts "ui" and "src" in a row, may load a module of ui/src.
const MAY_NAME_UI=/ui\/src|["'`]ui["'`]\s*,\s*["'`]src["'`]/;

// The imports a module makes as written: its imports and re-exports, and import() of a plain string. An import() of a
// computed name is kept apart (computed) with its text, since the script cannot tell what it loads, and with whether it
// names ui/src (namesUi): in its own text, or in a value the module gives a name the text reads, followed through the
// names that value reads in turn. cache keeps each module's answer for the run.
function moduleImports(path,cache){
  if(cache.has(path))return cache.get(path);
  const source=readFileSync(path,"utf8"),named=[],loads=[],values=new Map();
  const text=node=>source.slice(node.start,node.end);
  const give=(name,value)=>{if(!values.has(name))values.set(name,[]);values.get(name).push(value)};
  const walk=node=>{
    if(!node||typeof node.type!=="string")return;
    if((node.type==="ImportDeclaration"||((node.type==="ExportNamedDeclaration"||node.type==="ExportAllDeclaration")&&node.source))&&node.importKind!=="type"&&node.exportKind!=="type")named.push(node.source.value);
    // Every value the module gives a name, wherever it does, since the script does not tell which one an import() reads.
    if(node.type==="VariableDeclarator"&&node.id.type==="Identifier"&&node.init)give(node.id.name,node.init);
    if(node.type==="AssignmentExpression"&&node.left.type==="Identifier")give(node.left.name,node.right);
    const loaded=node.type==="ImportExpression"?node.source:node.type==="CallExpression"&&node.callee.type==="Import"?node.arguments[0]:null;
    if(loaded){
      const plain=loaded.type==="StringLiteral"?loaded.value:loaded.type==="TemplateLiteral"&&!loaded.expressions.length?loaded.quasis[0].value.cooked:null;
      if(plain!=null)named.push(plain);else loads.push({line:node.loc.start.line,node:loaded});
    }
    for(const child of children(node))walk(child);
  };
  walk(parseModule(source,path).program);
  const madeOf=(node,seen)=>{
    const parts=[text(node)];
    for(const name of usedNames(node)){
      if(seen.has(name))continue;
      seen.add(name);
      for(const value of values.get(name)||[])parts.push(madeOf(value,seen));
    }
    return parts.join("\n");
  };
  const computed=loads.map(({line,node})=>({line,text:text(node),namesUi:MAY_NAME_UI.test(madeOf(node,new Set()))}));
  const result={named,computed};
  cache.set(path,result);
  return result;
}

const inFolder=(folder,path)=>{const rel=relative(folder,path);return rel&&!rel.startsWith("..")&&!isAbsolute(rel)?rel.replace(/\\/g,"/"):null};

// The modules of ui/src a test file imports, directly or through the helper modules of tests/ it imports, named from
// ui/src (modules); those helpers, named from the repository (helpers); and the import() calls of a computed name that may
// load a module of ui/src, which the script cannot name (unnamed): one whose name holds ui/src, and in a file that
// imports no module of ui/src by a path written out any of them, since such a file may then be one of the suite's.
function uiImports(file,root,cache){
  const uiSrc=join(root,"ui","src"),testsDir=join(root,"tests"),modules=new Set(),helpers=new Set(),loads=[];
  const follow=(path,seen)=>{
    const {named,computed}=moduleImports(path,cache);
    for(const item of computed)loads.push({file:relative(root,path).replace(/\\/g,"/"),...item});
    for(const source of named){
      if(!/^\.{1,2}(\/|$)/.test(source))continue;
      const target=resolveModule(path,source)||resolve(dirname(path),source),module=inFolder(uiSrc,target);
      if(module){modules.add(module);continue}
      if(!inFolder(testsDir,target)||!/\.[cm]?[jt]sx?$/.test(target)||!isFile(target)||seen.has(target))continue;
      seen.add(target);helpers.add(relative(root,target).replace(/\\/g,"/"));
      follow(target,seen);
    }
  };
  const path=join(root,file);
  follow(path,new Set([path]));
  return {modules:[...modules].sort(),helpers:[...helpers].sort(),unnamed:loads.filter(item=>item.namesUi||!modules.size)};
}

// The unit tests: the tests of every file of tests/*.test.mjs that imports a module of ui/src, read with node:test as the
// runner. Each file names the modules of ui/src it imports (ui) and the helper modules of tests/ it imports them through
// (helpers). A file whose import() of a computed name may load a module of ui/src is listed too, as one the script cannot
// count in full, since it cannot tell whether the file belongs to the suite or which modules of ui/src it loads.
export function unitTests(root){
  const cache=new Map(),modules=new Map(),suite=[];
  const files=readdirSync(join(root,"tests"),{withFileTypes:true}).filter(entry=>entry.isFile()&&UNIT_FILE.test(entry.name)).map(entry=>"tests/"+entry.name).sort();
  for(const file of files){
    let imports,parsed;
    try{
      imports=uiImports(file,root,cache);
      if(!imports.modules.length&&!imports.unnamed.length)continue;
      parsed=specTests(readFileSync(join(root,file),"utf8"),file,{dir:root,modules,runner:NODE_TEST});
    }
    catch(error){throw new Error(file+" cannot be parsed: "+(error?.message||error))}
    for(const item of imports.unnamed)parsed.problems.push((item.file===file?"":item.file+" ")+"line "+item.line+": import("+item.text.replace(/\s+/g," ").slice(0,80)+") "
      +(item.namesUi?"may load a module of ui/src, which the script cannot name":"loads a module the script cannot name, and the file imports no module of ui/src by a path written out, so it may be one of the suite's")
      +"; import the module by its path written out");
    if(!parsed.tests.length&&!parsed.problems.length)parsed.problems.push("the script finds no test in it");
    const {file:name,...rest}=parsed;
    suite.push({file:name,ui:imports.modules,helpers:imports.helpers,...rest});
  }
  return suite;
}

// A helper module of tests/ that a unit test file imports and that declares tests itself adds them to that file's run,
// which this script does not follow, so such a module is reported instead of being left uncounted.
export function testsOutsideUnitFiles(root,suite){
  const found=[],modules=new Map();
  for(const file of [...new Set(suite.flatMap(item=>item.helpers))].sort()){
    let parsed;
    try{parsed=specTests(readFileSync(join(root,file),"utf8"),file,{dir:root,modules,runner:NODE_TEST})}catch{continue}
    if(parsed.tests.length)found.push({file,tests:parsed.tests.length,lines:parsed.tests.map(test=>test.line),unit:true});
  }
  return found;
}

// The counts the script prints: tests declared (each call that declares a test, which is what the ledger cites) and tests
// in a run (what the test runner makes of them, a declaration in a loop counting once per pass). The first three buckets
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
    inSkippedGroup:all.filter(test=>test.skipped&&!/^(skip|fixme|todo)/.test(test.kind)).length,
    conditional:all.filter(test=>test.conditional).length,
    conditionallySkipped:all.filter(test=>test.conditions.some(item=>item.kind==="skip"||item.kind==="fixme")).length,
    groups:suite.reduce((total,file)=>total+file.groups.length,0),
    serialGroups:suite.reduce((total,file)=>total+file.groups.filter(group=>group.mode==="serial").length+(file.mode==="serial"?1:0),0),
    conditions:conditions.length,
    conditionScopes:Object.fromEntries(["file","describe","hook","test"].map(scope=>[scope,conditions.filter(item=>item.scope===scope).length])),
  };
}

// The unit suite's counts: the suite's, with node:test's todo marks counted beside skip, and how many modules of ui/src
// the files import in all.
export function unitCounts(suite){
  const all=suite.flatMap(file=>file.tests);
  return {...suiteCounts(suite),declaredTodo:all.filter(test=>test.kind.startsWith("todo")).length,
    markedTodo:all.filter(test=>test.conditions.some(item=>item.kind==="todo")).length,modules:new Set(suite.flatMap(file=>file.ui)).size};
}

// Ledger citations. A row's "classic sources" cell names the tests it carries over by test file and title:
//   queue.spec.js "Codex follow-ups use the native persistent queue"   the test with exactly this title
//   native-providers.spec.js "the model menu opens on the checked"…    the one test whose title starts so ("..." works too)
//   queue.spec.js (all 2)                                              every test of the file, which must have exactly 2
//   tests/turn-outcome.test.mjs "a turn with no reply says how"…       a unit test, its file named from the repository
// Titles of one file follow its name, separated by commas, and files are separated by semicolons. Inside quotes a
// backslash takes the next character as it is (\" and \| in particular). A title that only its describe path tells apart
// is cited with that path, its parts joined by " › ". Titles are cited rather than lines because lines move whenever a
// test is added above them, while a title changes only when its test does.
// A behaviour no test pins names where it comes from instead, after "no test:", by file and line or lines, files named
// from the repository: no test: ui/src/App.jsx:775-797, ui/src/components/ThreadSidebar.jsx:115
// The new UI's side of a row is two more cells, which stay empty until the new UI has the behaviour (--carried lists those):
//   spec item   CONV-PLAN-01, WIRE-PLAN-01        the items of docs/ui-spec that state it, each a heading of a chapter
//   new test    ui-next/e2e/plans.spec.js "CONV-PLAN-01 a: a running turn's plan"…; tests/relay-turn-plan.test.mjs (all 9)
// A new test is cited as a classic one is, its file always named from the repository: a browser test or a unit test of the
// new UI, or a test of the server, which both UIs use.
const PATH_JOIN=" › ";
const testPath=test=>[...test.describe,test.title].join(PATH_JOIN);
const FILE_NAME=/^`?([\w.\/-]+\.(?:spec|test)\.[cm]?[jt]sx?)`?/;
const NO_TEST="no test:";
const SOURCE_LINES=/^`?([\w.\/-]+?):(\d+)(?:-(\d+))?`?(?=[\s,;]|$)/;
// A unit test file's name as the ledger cites it: tests/<name>.test.mjs.
const UNIT_CITE=/^tests\/[^/]+\.test\.mjs$/;
// The test files the new test column may name: ui-next/e2e/<name>.spec.js, which Playwright runs, and
// ui-next/src/<folders>/<name>.test.ts and tests/<name>.test.mjs, which Node's test runner runs.
const NEW_TEST_FILE=/^(?:ui-next\/e2e\/[\w.-]+\.spec\.js|ui-next\/src\/(?:[\w-]+\/)*[\w.-]+\.test\.ts|tests\/[\w.-]+\.test\.mjs)$/;
// An item of the spec: its id, <CHAPTER>-<AREA>-<nn> or PERF-P1, and the heading of a chapter that gives it.
const SPEC_ITEM=/^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/;
const ITEM_HEADING=/^#{1,6}\s+([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)(\s.*)?$/;

export function parseSources(cell){
  const refs=[],sources=[],problems=[],text=String(cell||"");
  let index=0,file=null,before=0,noTest=false;
  // A file that no title follows cites nothing, so it is named rather than read as an empty cell.
  const endFile=()=>{if(file&&refs.length===before)problems.push(file+" with no title after it; quote the test's title, or write (all n)");file=null};
  while(index<text.length){
    const char=text[index];
    if(char===";"){endFile();index++;continue}
    if(/[\s,]/.test(char)){index++;continue}
    if(text.startsWith(NO_TEST,index)){
      if(noTest||refs.length){problems.push("\"no test:\" in a cell that names "+(noTest?"it already":"tests"));break}
      noTest=true;index+=NO_TEST.length;continue;
    }
    if(noTest){
      const lines=SOURCE_LINES.exec(text.slice(index));
      if(!lines){problems.push("cannot read \""+text.slice(index,index+40)+"\" after \"no test:\", which takes file:line or file:line-line");break}
      sources.push({path:lines[1],from:Number(lines[2]),to:Number(lines[3]??lines[2])});
      index+=lines[0].length;continue;
    }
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
    if(name){endFile();file=name[1];before=refs.length;index+=name[0].length;continue}
    problems.push("cannot read \""+text.slice(index,index+40)+"\"");break;
  }
  if(index>=text.length)endFile();
  if(noTest&&!sources.length&&!problems.length)problems.push("\"no test:\" names no file:line");
  return {refs,sources,problems};
}

// The new UI's side of a row: the spec items it names (items), the tests its new test cell cites (tests), and what of the
// two cells cannot be read (unread).
function parseCarried(itemCell,testCell){
  const items=[],unread=[],tests=parseSources(testCell);
  if(itemCell)for(const part of itemCell.split(",").map(text=>text.trim())){
    if(SPEC_ITEM.test(part))items.push(part);
    else unread.push("spec item: cannot read \""+part+"\"; name items by their ids, separated by commas");
  }
  for(const problem of tests.problems)unread.push("new test: "+problem);
  if(tests.sources.length)unread.push("new test: \"no test:\" belongs to the classic sources; a new test is a test");
  return {items,tests:tests.refs,unread};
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
// come from the column the table's header names "classic sources". A row must name a source there: the tests that pin
// its behaviour, or the file:line it comes from after "no test:". Its spec items and new tests come from the columns of
// those names, which a table may leave out, as it may the milestone, the behaviour and the status. lost names the rows that
// are in no such table, which the script cannot read at all.
export const LEDGER_ID=/^LEDGER-[A-Z][A-Z0-9]*-\d+$/;
export function parseLedger(text){
  const rows=[],problems=[],lost=[];let header=null;
  String(text||"").split(/\r?\n/).forEach((line,index)=>{
    if(!line.trim().startsWith("|")){header=null;return}
    const cells=splitRow(line.trim()),names=cells.map(cell=>cell.toLowerCase());
    if(names.includes("classic sources")){header=new Map(names.map((name,column)=>[name,column]));return}
    if(!/^LEDGER-/.test(cells[0]))return;
    const number=index+1;
    if(!LEDGER_ID.test(cells[0]))problems.push("line "+number+": "+cells[0]+" is not an id of the form LEDGER-<AREA>-<n>");
    if(!header){lost.push("line "+number+": "+cells[0]+" is in a table with no \"classic sources\" column");problems.push(lost.at(-1));return}
    const cell=name=>header.has(name)?cells[header.get(name)]||"":"";
    const sources=parseSources(cell("classic sources")),carried=parseCarried(cell("spec item"),cell("new test"));
    for(const problem of [...sources.problems,...carried.unread])problems.push("line "+number+" ("+cells[0]+"): "+problem);
    if(!sources.refs.length&&!sources.sources.length&&!sources.problems.length)problems.push("line "+number+" ("+cells[0]+"): the row names no source; cite the tests that pin it, or write no test: and the file:line it comes from");
    rows.push({id:cells[0],line:number,refs:sources.refs,sources:sources.sources,status:cell("status"),milestone:cell("milestone"),behaviour:cell("behaviour"),...carried});
  });
  const seen=new Map();
  for(const row of rows){if(seen.has(row.id))problems.push("line "+row.line+": "+row.id+" is also the id of line "+seen.get(row.id));else seen.set(row.id,row.line)}
  return {rows,problems,lost};
}

function refText(ref){
  return ref.file+" "+(ref.all!=null?"(all "+ref.all+")":"\""+ref.text+"\""+(ref.prefix?"…":""));
}
const sourceText=source=>source.path+":"+source.from+(source.to!==source.from?"-"+source.to:"");

export function citedTests(ref,byFile){
  const tests=byFile.get(ref.file)||[];
  if(ref.all!=null)return tests;
  const subject=ref.text.includes(PATH_JOIN)?testPath:test=>test.title;
  return tests.filter(test=>ref.prefix?subject(test).startsWith(ref.text):subject(test)===ref.text);
}

// The lines of a text file, not counting the empty one after a final line break; null when it cannot be read.
function lineCount(path){
  try{const text=readFileSync(path,"utf8");return text.split(/\r?\n/).length-(/\r?\n$/.test(text)?1:0)}
  catch{return null}
}

// The items of the spec by id, each with whether its heading marks it Removed: every heading of a chapter in docs/ui-spec
// that begins with an item's id. A repository without the folder has none.
export function specItems(repository){
  const dir=join(repository,"docs","ui-spec"),items=new Map();
  let chapters=[];
  try{chapters=readdirSync(dir).filter(name=>name.endsWith(".md")).sort()}catch{return items}
  for(const chapter of chapters)for(const line of readFileSync(join(dir,chapter),"utf8").split(/\r?\n/)){
    const heading=ITEM_HEADING.exec(line);
    if(heading&&!items.has(heading[1]))items.set(heading[1],{chapter,removed:/\bRemoved\b/.test(heading[2]||"")});
  }
  return items;
}

// The tests of a file the new test column names, or why it can name none there (fault). modules shares what the files of one
// run import, kept apart for each of the two runners.
export function newTestFile(repository,file,modules=new Map()){
  if(!NEW_TEST_FILE.test(file))return {fault:" is no test file of the new UI or the server (ui-next/e2e/*.spec.js, ui-next/src/**/*.test.ts or tests/*.test.mjs)"};
  if(!isFile(join(repository,file)))return {fault:": there is no such file"};
  const runner=file.startsWith("ui-next/e2e/")?PLAYWRIGHT:NODE_TEST;
  if(!modules.has(runner))modules.set(runner,new Map());
  try{return {tests:specTests(readFileSync(join(repository,file),"utf8"),file,{dir:repository,modules:modules.get(runner),runner}).tests}}
  catch(error){return {fault:": the file cannot be parsed: "+(error?.message||error)}}
}

// What does not hold in the rows' spec items and new tests, as one list of { row, text } for each column. An item must be a
// heading of a chapter, and not one marked Removed, which states nothing any more. A new test must name what it says it
// names, as a classic source must, and that test must run: one marked skip, fixme or todo pins nothing. Only the test files
// the rows name are read, so this costs little while few rows name one.
function checkCarried(rows,repository){
  const items=[],tests=[],files=new Map(),byFile=new Map(),modules=new Map();
  const known=rows.some(row=>row.items.length)?specItems(repository):new Map();
  const marks=test=>test.conditions.filter(item=>/^(skip|fixme|todo)$/.test(item.kind)&&item.when==="always");
  for(const row of rows){
    for(const id of row.items){
      const item=known.get(id);
      if(!item)items.push({row,text:id+" is no heading of a chapter in docs/ui-spec"});
      else if(item.removed)items.push({row,text:id+" is marked Removed in "+item.chapter});
    }
    for(const ref of row.tests){
      if(!files.has(ref.file)){files.set(ref.file,newTestFile(repository,ref.file,modules));byFile.set(ref.file,files.get(ref.file).tests)}
      const {fault}=files.get(ref.file),found=citedTests(ref,byFile),idle=found.find(test=>test.skipped||marks(test).length);
      if(fault)tests.push({row,text:refText(ref)+fault});
      else if(ref.all!=null&&found.length!==ref.all)tests.push({row,text:refText(ref)+": the file has "+found.length+" tests"});
      else if(ref.all==null&&found.length!==1)tests.push({row,text:refText(ref)+(found.length?" matches "+found.length+" tests; a title names one":" matches no test")});
      else if(idle)tests.push({row,text:refText(ref)+": the test "+quoteTitle(idle.title)+" never runs, as it is marked "+(idle.skipped||marks(idle)[0].kind)});
    }
  }
  return {items,tests};
}

// The rows of the milestones named that the new UI does not carry yet, which --carried lists: every row to keep that names no
// spec item, no new test, or one that does not hold (checkCarried), with why. wanted is every row to keep of those
// milestones, and lost the rows the script cannot read, since one of them may be theirs.
export function carriedRows(ledgerText,milestones,{repository=root}={}){
  const {rows,lost}=parseLedger(ledgerText),faults=new Map();
  const wanted=rows.filter(row=>milestones.includes(row.milestone)&&!/^drop\b/.test(row.status)),{items,tests}=checkCarried(wanted,repository);
  for(const {row,text} of [...items,...tests]){if(!faults.has(row))faults.set(row,[]);faults.get(row).push(text)}
  const left=wanted.map(row=>({row,why:[!row.items.length&&"no spec item",!row.tests.length&&"no new test",...row.unread,...(faults.get(row)||[])].filter(Boolean)})).filter(item=>item.why.length);
  return {wanted,left,lost,ok:!left.length&&!lost.length};
}

// Checks the ledger against the suites (one list of the e2e suite's and the unit suite's files): every test must be cited,
// and every citation must name what it says it names (one test for a title, every test of the file for (all n)). outside
// lists helper modules that declare tests (testsOutsideSpecs, testsOutsideUnitFiles), which the ledger cannot cite and the
// check therefore refuses. A test file whose tests the script cannot all see (uncountable) fails the check too, whatever
// the ledger cites, since a test it cannot see no row can cite. The file:line sources of rows no test pins must name lines
// of a file of the repository (repository, this one by default), and so must the spec items and the new tests hold there
// (checkCarried); a row may leave those two cells empty.
export function checkLedger(suite,ledgerText,{outside=[],repository=root}={}){
  const {rows,problems}=parseLedger(ledgerText);
  for(const item of outside){
    const where=item.unit?"a test file":"a spec file";
    problems.push(item.file+" declares "+item.tests+" test"+(item.tests>1?"s":"")+" outside "+where+" (line "+item.lines.join(", ")+"); move them into "+where+" so they can be counted and cited");
  }
  const byFile=new Map(suite.map(file=>[file.file,file.tests])),cited=new Map(),missing=[],sources=[],lines=new Map();
  for(const row of rows)for(const ref of row.refs){
    const where=row.id+" (line "+row.line+"): "+refText(ref);
    if(!byFile.has(ref.file)){missing.push(where+(UNIT_CITE.test(ref.file)?" names no unit test file of the suite (a tests/*.test.mjs that imports ui/src)":" names no spec file of the suite"));continue}
    const found=citedTests(ref,byFile);
    if(ref.all!=null&&found.length!==ref.all){missing.push(where+": the file has "+found.length+" tests");continue}
    if(ref.all==null&&found.length!==1){missing.push(where+(found.length?" matches "+found.length+" tests; a title names one":" matches no test"));continue}
    for(const test of found){if(!cited.has(test))cited.set(test,[]);cited.get(test).push(row.id)}
  }
  for(const row of rows)for(const source of row.sources){
    const where=row.id+" (line "+row.line+"): no test: "+sourceText(source),path=resolve(repository,source.path);
    if(!inFolder(repository,path)){sources.push(where+" names a file outside the repository");continue}
    if(!lines.has(path))lines.set(path,isFile(path)?lineCount(path):null);
    const count=lines.get(path);
    if(count==null){sources.push(where+": there is no such file");continue}
    if(source.from<1||source.to<source.from||source.to>count)sources.push(where+": "+(source.to<source.from?"the lines run backwards":"the file has "+count+" lines"));
  }
  const carried=checkCarried(rows,repository),place=({row,text})=>row.id+" (line "+row.line+"): "+text;
  const uncited=suite.flatMap(file=>file.tests.filter(test=>!cited.has(test)).map(test=>({test,cite:citation(test,file.tests)})));
  const twice=[...cited].filter(([,ids])=>new Set(ids).size>1).map(([test,ids])=>({test,ids:[...new Set(ids)]}));
  const uncountable=suite.filter(file=>file.problems?.length).map(file=>({file:file.file,problems:file.problems}));
  return {rows,uncited,missing,sources,problems,twice,uncountable,items:carried.items.map(place),tests:carried.tests.map(place),
    ok:!uncited.length&&!missing.length&&!sources.length&&!problems.length&&!uncountable.length&&!carried.items.length&&!carried.tests.length};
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

function unitCountsReport(suite,shown,outside=[]){
  const counts=unitCounts(suite),lines=[],plus=counts.inRunKnown?"":"+";
  lines.push("Unit tests that import ui/src, tests/*.test.mjs"+(shown==="."?"":" of "+shown)+", parsed without running: "+counts.files+" files, "+counts.declared+" tests declared, "+counts.inRun+plus+" in a run;"
    +" they import "+counts.modules+" module"+(counts.modules===1?"":"s")+" of ui/src."+(counts.uncountable?" "+counts.uncountable+" test file"+(counts.uncountable>1?"s cannot":" cannot")+" be counted in full, as listed at the end.":""));
  lines.push("");
  lines.push("declared  in a run  file");
  for(const file of suite){
    const runs=file.tests.reduce((total,test)=>total+(test.runs??1),0),unknown=file.tests.some(test=>test.runs==null);
    lines.push(pad(file.tests.length,8)+pad(runs+(unknown?"+":""),10)+"  "+file.file+(file.problems?.length?" (cannot be counted)":""));
  }
  lines.push(pad(counts.declared,8)+pad(counts.inRun+plus,10)+"  total");
  lines.push("");
  lines.push("How each kind was counted. A file is listed when it is one of tests/*.test.mjs, the files package.json's test script");
  lines.push("runs, and imports a module of ui/src, directly or through a helper module of tests/ (--list names the modules). A");
  lines.push("declared test is one call that declares a test (test() or it(), also as .skip, .todo or .only, titled as written or");
  lines.push("after its body's name as node:test titles it), which is what the ledger cites; a test in a run is what node:test makes");
  lines.push("of it. Tests are found on node:test's test however a file gets it: its default export, test or it under any name, the");
  lines.push("module imported whole, or a local module that exports it.");
  const rule=(number,text)=>lines.push(pad(number,6)+"  "+text),more=text=>lines.push("        "+text);
  rule(counts.plain,"declared outside any loop or helper function: one test each, declared and in a run.");
  rule(counts.looped,"declared inside a loop: one declared test each, its title as written, with ${...} for the parts each pass fills");
  more("in. In a run they make "+counts.loopedRuns+(counts.loopedUnknown?"+":"")+" tests, one per pass, the passes counted from the list the loop walks.");
  if(counts.loopedUnknown)more(counts.loopedUnknown+" whose list is built at run time count as 1, shown with a +.");
  rule(counts.inHelper,"declared inside a helper function: in a run they make "+counts.inHelperRuns+(counts.inHelperUnknown?"+":"")+" tests, one per call of the helper.");
  if(counts.inHelperUnknown)more(counts.inHelperUnknown+" in a callback whose calls cannot be counted count as 1, shown with a +.");
  rule(counts.declared,"declared in all, "+counts.inRun+plus+" in a run.");
  lines.push("Marks, counted within the above (shown by --list):");
  rule(counts.only,"test.only");
  rule(counts.declaredSkip+counts.declaredTodo,"test.skip or test.todo ("+counts.declaredSkip+" skip, "+counts.declaredTodo+" todo)");
  rule(counts.inSkippedGroup,"inside describe.skip or describe.todo");
  rule(counts.conditional,"declared under an if, ?: or && (conditional)");
  rule(counts.conditionallySkipped,"skipped by a skip option or by t.skip(), always or when a condition holds");
  rule(counts.markedTodo,"marked todo by a todo option or by t.todo()");
  lines.push("Not tests:");
  rule(counts.groups,"describe and suite groups: their titles make each test's describe path.");
  rule("","Hooks (before, after, beforeEach, afterEach), mocks and the test context's other calls.");
  for(const item of outside)lines.push("Not counted: "+item.file+" declares "+item.tests+" test"+(item.tests>1?"s":"")+" outside a test file (line "+item.lines.join(", ")+").");
  for(const file of suite)for(const problem of file.problems||[])lines.push("Cannot be counted: "+file.file+": "+problem+".");
  return lines.join("\n");
}

// One line per test; a unit test's line ends with the modules of ui/src its file imports.
function listReport(suite){
  const lines=[];
  for(const file of suite){
    const imports=file.ui?"  [ui/src: "+file.ui.join(", ")+"]":"";
    for(const test of file.tests){
      const marks=[test.runs!==1?"x"+(test.runs??"?"):"",test.kind!=="test"?test.kind:"",test.skipped&&test.kind==="test"?"in a "+test.skipped+" group":"",
        test.conditional?"conditional":"",test.helper?"in "+test.helper:"",test.pathKnown===false?"describe path unknown":"",
        ...test.conditions.map(item=>item.kind+" when "+item.when)].filter(Boolean);
      lines.push(file.file+":"+test.line+"  "+(marks.length?"["+marks.join("; ")+"] ":"")+testPath(test)+imports);
    }
  }
  for(const file of suite)for(const problem of file.problems||[])lines.push(file.file+"  [cannot be counted] "+problem);
  return lines.join("\n");
}

// suites holds the e2e suite's files (e2e) and the unit suite's (unit), each null when the run did not read it.
function checkReport(result,suites,ledgerPath){
  const lines=[],uncited=new Set(result.uncited.map(item=>item.test)),parts=[];
  const citedIn=suite=>suite.reduce((total,file)=>total+file.tests.filter(test=>!uncited.has(test)).length,0);
  if(suites.e2e){const counts=suiteCounts(suites.e2e);parts.push(citedIn(suites.e2e)+" of the "+counts.declared+" tests declared in "+counts.files+" spec files ("+counts.inRun+" in a run)")}
  if(suites.unit){const counts=suiteCounts(suites.unit);parts.push(citedIn(suites.unit)+" of the "+counts.declared+" unit tests declared in "+counts.files+" test files that import ui/src ("+counts.inRun+" in a run)")}
  lines.push("Ledger "+ledgerPath+": "+result.rows.length+" rows cite "+parts.join(" and ")+".");
  const noTest=result.rows.filter(row=>row.sources.length).length;
  if(noTest)lines.push(noTest+" of the rows name"+(noTest>1?"":"s")+" no test and the file:line "+(noTest>1?"they come":"it comes")+" from instead.");
  const withItem=result.rows.filter(row=>row.items.length).length,withTest=result.rows.filter(row=>row.tests.length).length;
  if(withItem||withTest)lines.push("The new UI's side: "+withItem+" of the rows name a spec item and "+withTest+" a new test.");
  if(result.uncited.length){
    lines.push("","Tests no row cites ("+result.uncited.length+"):");
    for(const {test,cite} of result.uncited)lines.push("  "+test.file+":"+test.line+"  cite as: "+cite);
  }
  if(result.missing.length){
    lines.push("","Citations that name no test of the suite ("+result.missing.length+"):");
    for(const item of result.missing)lines.push("  "+item);
  }
  if(result.sources.length){
    lines.push("","Sources that name no lines of a file ("+result.sources.length+"):");
    for(const item of result.sources)lines.push("  "+item);
  }
  if(result.items.length){
    lines.push("","Spec items that no chapter states ("+result.items.length+"):");
    for(const item of result.items)lines.push("  "+item);
  }
  if(result.tests.length){
    lines.push("","New tests that do not hold ("+result.tests.length+"):");
    for(const item of result.tests)lines.push("  "+item);
  }
  if(result.problems.length){
    lines.push("","Ledger lines that cannot be read ("+result.problems.length+"):");
    for(const item of result.problems)lines.push("  "+item);
  }
  const unitFiles=new Set((suites.unit||[]).map(file=>file.file));
  for(const [label,list] of [["Spec files",result.uncountable.filter(item=>!unitFiles.has(item.file))],["Unit test files",result.uncountable.filter(item=>unitFiles.has(item.file))]]){
    if(!list.length)continue;
    lines.push("",label+" the script cannot count in full ("+list.length+"):");
    for(const item of list)for(const problem of item.problems)lines.push("  "+item.file+": "+problem);
  }
  if(result.twice.length)lines.push("","Tests cited by more than one row: "+result.twice.length+" (allowed: a test can pin more than one behaviour).");
  if(result.ok)lines.push("",noTest?"Every test is cited by a row, every citation names a test, and every row that names no test names lines of a file.":"Every test is cited by a row, and every citation names a test.");
  return lines.join("\n");
}

// How many rows of each milestone the new UI carries, and the rows it does not carry yet, each with why and with the start of
// its behaviour.
function carriedReport(result,milestones,ledgerPath){
  const lines=[],start=text=>text.length>100?text.slice(0,100).replace(/\s+\S*$/,"")+"…":text;
  const counts=milestones.map(name=>{const all=result.wanted.filter(row=>row.milestone===name).length;return name+" "+(all-result.left.filter(({row})=>row.milestone===name).length)+" of "+all});
  lines.push("Ledger "+ledgerPath+", rows to keep that name a spec item and a new test: "+counts.join(", ")+".");
  if(result.left.length){
    lines.push("","Rows the new UI does not carry yet ("+result.left.length+"):");
    for(const {row,why} of result.left)lines.push("  "+row.id+" (line "+row.line+", "+row.milestone+"): "+why.join("; ")+". "+start(row.behaviour));
  }
  if(result.lost.length){
    lines.push("","Ledger lines that cannot be read ("+result.lost.length+"):");
    for(const item of result.lost)lines.push("  "+item);
  }
  return lines.join("\n");
}

const USAGE="Usage: node scripts/ui-ledger.mjs [--list | --json | --check] [--carried <milestones, as in M1,M2>] [--dir <e2e folder>] [--root <repository>] [--ledger <ledger.md>]";

// Returns the exit code: 0, 1 when --check finds a test no row cites, a citation that names no test, a row that names no
// source, a source that names no lines of a file, a spec item no chapter states or a new test that does not hold, or when
// --carried finds a row the new UI does not carry yet, 2 when the arguments, a suite or the ledger cannot be read. An
// unknown argument is refused, so that a mistyped --check never passes as a plain count, and so is a milestone no row has.
export function main(argv=process.argv.slice(2),{log=console.log,cwd=process.cwd()}={}){
  const flags=new Set(["--list","--json","--check"]),values=new Set(["--dir","--root","--ledger","--carried"]),options={};
  for(let index=0;index<argv.length;index++){
    const arg=argv[index];
    if(flags.has(arg))options[arg]=true;
    else if(values.has(arg)&&index+1<argv.length)options[arg]=argv[++index];
    else{log("Unknown or incomplete argument "+JSON.stringify(arg)+".\n"+USAGE);return 2}
  }
  if([...flags].filter(flag=>options[flag]).length>1){log("Pick one of --list, --json and --check.\n"+USAGE);return 2}
  // An empty list of milestones is one no row has, never a run without --carried.
  const milestones=options["--carried"]?.split(",").map(name=>name.trim());
  if(milestones&&(options["--list"]||options["--json"])){log("--carried goes alone or with --check.\n"+USAGE);return 2}
  // A run that names neither suite reads both of this repository's; one that names a suite reads only what it names.
  const both=!options["--dir"]&&!options["--root"],shown=path=>relative(cwd,path).replace(/\\/g,"/")||".";
  const dir=options["--dir"]||both?resolve(cwd,options["--dir"]||join(root,"ui","e2e")):null;
  const repository=options["--root"]||both?resolve(cwd,options["--root"]||root):null;
  const ledgerPath=resolve(cwd,options["--ledger"]||join(root,"docs","ui-spec","ledger.md"));
  let ledger=null,carried=null;
  if(options["--check"]||milestones){try{ledger=readFileSync(ledgerPath,"utf8")}catch(error){log("Cannot read the ledger "+ledgerPath+": "+(error?.message||error));return 2}}
  if(milestones){
    const result=carriedRows(ledger,milestones,{repository:repository||root});
    const strange=milestones.filter(name=>!result.wanted.some(row=>row.milestone===name));
    if(strange.length){log("No row to keep has the milestone "+strange.map(name=>JSON.stringify(name)).join(" or ")+".\n"+USAGE);return 2}
    carried={code:result.ok?0:1,report:carriedReport(result,milestones,shown(ledgerPath))};
    // The rows alone need neither suite read.
    if(!options["--check"]){log(carried.report);return carried.code}
  }
  let e2e=null,unit=null,e2eOutside=[],unitOutside=[];
  if(dir){try{e2e=suiteTests(dir);e2eOutside=testsOutsideSpecs(dir)}catch(error){log("Cannot read the suite in "+dir+": "+(error?.message||error));return 2}}
  if(repository){try{unit=unitTests(repository);unitOutside=testsOutsideUnitFiles(repository,unit)}catch(error){log("Cannot read the unit tests in "+repository+": "+(error?.message||error));return 2}}
  const suite=[...(e2e||[]),...(unit||[])],outside=[...e2eOutside,...unitOutside];
  if(options["--json"]){
    const files=list=>list.map(file=>({...file,tests:file.tests.map(test=>({...test,cite:citation(test,file.tests)}))}));
    const json=e2e?{dir:shown(dir),counts:suiteCounts(e2e),outside:e2eOutside,files:files(e2e)}:{};
    if(unit)json.unit={root:shown(repository),counts:unitCounts(unit),outside:unitOutside,files:files(unit)};
    log(JSON.stringify(json,null,1));
    return 0;
  }
  if(options["--list"]){log(listReport(suite));return 0}
  if(options["--check"]){
    const result=checkLedger(suite,ledger,{outside,repository:repository||root});
    log(checkReport(result,{e2e,unit},shown(ledgerPath)));
    if(carried)log("\n"+carried.report);
    return result.ok&&!carried?.code?0:1;
  }
  log([e2e?countsReport(e2e,shown(dir),e2eOutside):null,unit?unitCountsReport(unit,shown(repository),unitOutside):null].filter(Boolean).join("\n\n"));
  return 0;
}

if(resolve(process.argv[1]||"")===fileURLToPath(import.meta.url))process.exitCode=main();
