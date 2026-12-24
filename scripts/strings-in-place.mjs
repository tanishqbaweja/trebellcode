import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The new UI's words stand in one module by id (ui-next/src/strings/strings.ts), which nearly every other module asks. Bundled as it
// stands, the app's first load would carry the words of all its parts, each with its id twice (docs/ui-spec/16-performance.md,
// PERF-BUDGET-01). So the build puts every string where it is used: t("conv.reply.copy") becomes t("Copy") in the part that shows it. An
// id a module hands on before it reaches t (a table of ids, a line kept in a draft) is told to the string module by the module that names
// it. The development server and the unit tests read the table itself. A chapter with many words keeps them in a file beside that module,
// which the table takes in by its name.
const MODULE=/[\\/]ui-next[\\/]src[\\/]strings[\\/]strings\.ts$/;
const TABLE="const BY_ID: Record<string, StringEntry> = STRINGS;",BUILT="const BY_ID: Record<string, StringEntry> = Object.create(null);";

/** The strings of the module's source by id. readBeside: the source of a module it takes strings from, by the name it imports. */
export function stringTable(source,readBeside=name=>{throw new Error(`The string module takes strings from ${name}, which was not given`)}){
  const { parse }=createRequire(import.meta.url)("@babel/parser");
  const read=node=>node.type==="StringLiteral"?node.value:Object.fromEntries(node.properties.map(property=>[property.key.name??property.key.value,property.value.value]));
  const tableOf=(source,name)=>{
    const {body}=parse(source,{sourceType:"module",plugins:["typescript"]}).program,from=new Map();
    for(const statement of body)if(statement.type==="ImportDeclaration")for(const item of statement.specifiers)from.set(item.local.name,statement.source.value);
    for(const statement of body){
      const declaration=statement.type==="ExportNamedDeclaration"?statement.declaration:statement,declared=declaration?.type==="VariableDeclaration"?declaration.declarations[0]:null;if(declared?.id.name!==name)continue;
      let object=declared.init;while(object&&object.type!=="ObjectExpression")object=object.expression;
      return object.properties.flatMap(property=>property.type==="SpreadElement"?tableOf(readBeside(from.get(property.argument.name)),property.argument.name):[[property.key.value,read(property.value)]]);
    }
    throw new Error(`The string module has no table named ${name}`);
  };
  return new Map(tableOf(source,"STRINGS"));
}

/** The strings by id of the module in a file, with those it takes from the files beside it. */
export const stringTableAt=module=>stringTable(readFileSync(module,"utf8"),name=>readFileSync(join(dirname(module),`${name}.ts`),"utf8"));

const isNode=value=>value&&typeof value==="object"&&typeof value.type==="string";
/** The literals an expression can come out as: itself, or those of its branches. */
function outcomes(node){
  if(node?.type==="Literal")return [node];
  if(node?.type==="ConditionalExpression")return [...outcomes(node.consequent),...outcomes(node.alternate)];
  if(node?.type==="LogicalExpression")return [...outcomes(node.left),...outcomes(node.right)];
  return [];
}

/** A module's code with its strings in place, or null when it names none. program: the code's syntax tree; from: how it imports the string module. */
export function stringsInPlace(code,program,table,from){
  const asks=new Set(program.body.flatMap(statement=>statement.type==="ImportDeclaration"&&/(?:^|\/)strings(?:\.ts)?$/.test(String(statement.source.value))?statement.specifiers.filter(item=>item.imported?.name==="t").map(item=>item.local.name):[]));
  const placed=new Map(),handedOn=new Map();
  const visit=node=>{
    if(node.type==="ImportDeclaration"||node.type==="ExportAllDeclaration")return;
    if(node.type==="CallExpression"&&node.callee.type==="Identifier"&&asks.has(node.callee.name))for(const literal of outcomes(node.arguments[0]))if(table.has(literal.value))placed.set(literal.start,literal);
    if(node.type==="Literal"&&table.has(node.value)&&!placed.has(node.start))handedOn.set(node.value,table.get(node.value));
    for(const [key,value] of Object.entries(node)){
      // A name of a field and a test's hook can read like an id, and neither is ever shown.
      if(node.type==="Property"&&(key==="key"||(key==="value"&&node.key.value==="data-tb")))continue;
      if(Array.isArray(value)){for(const child of value)if(isNode(child))visit(child)}else if(isNode(value))visit(value);
    }
  };
  visit(program);
  if(!placed.size&&!handedOn.size)return null;
  let next=code;
  for(const {start,end,value} of [...placed.values()].sort((a,b)=>b.start-a.start))next=next.slice(0,start)+JSON.stringify(table.get(value))+next.slice(end);
  return handedOn.size?`import { placeStrings as $placeStrings } from ${JSON.stringify(from)};$placeStrings(${JSON.stringify(Object.fromEntries(handedOn))});\n${next}`:next;
}

/** A Vite plugin that puts the strings in place. It runs after the sources became plain JavaScript. */
export function stringsWhereUsed(module=fileURLToPath(new URL("../ui-next/src/strings/strings.ts",import.meta.url))){
  const source=readFileSync(module,"utf8"),table=stringTableAt(module);
  // Without this line the build would leave the whole table in and still find every string, so nothing but its size would tell.
  if(source.split(TABLE).length!==2)throw new Error(`The string module does not hold its lookup as ${JSON.stringify(TABLE)}`);
  const from=module.replaceAll("\\","/");
  return [
    {name:"trebell-string-table",apply:"build",enforce:"pre",transform:(code,id)=>MODULE.test(id.split("?")[0])?{code:code.replace(TABLE,BUILT),map:null}:null},
    {name:"trebell-strings-where-used",apply:"build",enforce:"post",transform(code,id){
      const file=id.split("?")[0];if(MODULE.test(file)||/[\\/]node_modules[\\/]/.test(file)||!/\.(?:tsx?|m?js)$/.test(file))return null;
      const next=stringsInPlace(code,this.parse(code),table,from);return next===null?null:{code:next,map:null};
    }},
  ];
}
