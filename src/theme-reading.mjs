// Reading colour themes (docs/ui-spec/09-settings.md SETTINGS-THEMES-01, SETTINGS-LOOK-01, S3-15): Trebell Code's own files and those made for
// VS Code. The server reads the themes folder and the library with it, and the window the files a person brings in, so one file gives the same
// theme on every way in. Nothing here needs Node or a browser.

const SHORT=/^#[0-9a-f]{3,4}$/i,LONG=/^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;
const parts=hex=>[1,3,5].map(at=>parseInt(hex.slice(at,at+2),16));
const written=channels=>"#"+channels.map(value=>Math.max(0,Math.min(255,Math.round(value))).toString(16).padStart(2,"0")).join("");
/** A colour as "#rrggbb", or null for anything that is none. One of four or eight digits lets some of what is behind it through, which is mixed in. */
export function solidColour(value,behind="#000000"){
  const text=typeof value==="string"?value.trim():"",long=SHORT.test(text)?"#"+[...text.slice(1)].map(digit=>digit+digit).join(""):LONG.test(text)?text:null;
  if(!long)return null;
  if(long.length===7)return long.toLowerCase();
  const share=parseInt(long.slice(7),16)/255,back=parts(solidColour(behind)??"#000000");
  return written(parts(long).map((channel,at)=>channel*share+back[at]*(1-share)));
}

/** A theme file's text as JSON: with a byte order mark, comments and commas at the end of a list, as VS Code writes them. Throws for anything else. */
export function parseThemeJson(text){
  const source=String(text??"").replace(/^\uFEFF/,"");let clean="",comma=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i],next=source[i+1];
    if(ch==="/"&&next==="/"){const end=source.indexOf("\n",i);i=end<0?source.length:end-1;continue}
    if(ch==="/"&&next==="*"){const end=source.indexOf("*/",i+2);i=end<0?source.length:end+1;continue}
    if(ch===" "||ch==="\n"||ch==="\r"||ch==="\t"){clean+=ch;continue}
    // A comma is written once the next token shows it is not a trailing one.
    if(comma&&ch!=="}"&&ch!=="]")clean+=",";
    comma=ch===",";if(comma)continue;
    if(ch==='"'){let end=i+1;while(end<source.length&&source[end]!=='"')end+=source[end]==="\\"?2:1;clean+=source.slice(i,end+1);i=end;continue}
    clean+=ch;
  }
  return JSON.parse(comma?clean+",":clean);
}

/** Why a file is no theme: "not-json" or "no-background". */
export class ThemeRefused extends Error{constructor(why){super(why==="not-json"?"The file is not JSON.":"The file names no background colour.");this.why=why}}
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);

// Where a VS Code theme names each colour, the first that is there counting. The four in COLOURS keep the names the classic UI reads.
const COLOURS={foreground:["editor.foreground","foreground"],error:["errorForeground","editorError.foreground"],warning:["editorWarning.foreground","notificationsWarningIcon.foreground"],success:["testing.iconPassed","gitDecoration.addedResourceForeground"],terminalSelection:["terminal.selectionBackground"]};
const ROLES={"text-3":["descriptionForeground"],sidebar:["sideBar.background"],card:["editorWidget.background"],raised:["list.hoverBackground"],"code-bg":["textCodeBlock.background"],border:["panel.border","editorGroup.border"],"border-strong":["input.border"],del:["gitDecoration.deletedResourceForeground"]};
const ACCENT=["focusBorder","button.background","activityBarBadge.background","editorCursor.foreground"];
/** The colours a theme can name beside its background, its accent and the four the classic UI knows, by their token's name. */
export const THEME_ROLES=Object.freeze(["text-2","text-3","sidebar","card","raised","code-bg","border","border-strong","del"]);
const CODE={comment:["comment"],keyword:["keyword","storage"],string:["string"],number:["constant.numeric","constant"],function:["entity.name.function","support.function"],variable:["variable.parameter","variable"],sign:["punctuation","keyword.operator"],link:["markup.underline.link"]};
export const CODE_COLOURS=Object.freeze(["text",...Object.keys(CODE)]);

// The colour the rules give a scope: the rule that names it most closely, and of several the last one.
function scopeColour(rules,scope,behind){
  let best=null,closest=-1;
  for(const rule of Array.isArray(rules)?rules:[]){
    const colour=solidColour(rule?.settings?.foreground,behind);if(!colour)continue;
    for(const selector of (Array.isArray(rule.scope)?rule.scope:String(rule.scope??"").split(",")).map(item=>String(item).trim()))
      if(selector&&(selector===scope||scope.startsWith(selector+"."))&&selector.length>=closest){best=colour;closest=selector.length}
  }
  return best;
}
/** The nine colours of code: a file's own code, else those of a VS Code theme's tokenColors. */
export function codeColours(theme,background){
  const behind=solidColour(background)??"#000000",own=isRecord(theme?.code)?theme.code:{},named={text:solidColour(own.text,behind)??solidColour(theme?.colors?.["editor.foreground"],behind)};
  for(const [name,scopes] of Object.entries(CODE))named[name]=solidColour(own[name],behind)??scopes.map(scope=>scopeColour(theme?.tokenColors,scope,behind)).find(Boolean);
  return Object.fromEntries(Object.entries(named).filter(([,colour])=>colour));
}

const brightness=hex=>{const [r,g,b]=parts(hex).map(channel=>{const c=channel/255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
/**
 * A theme as Trebell Code keeps it: {id, name, appearance, canvas, accent?, colors, roles, code}, from the JSON of a file, of the themes
 * folder or of one it keeps already. Throws ThemeRefused without a background.
 */
export function themeOf(source,{id="custom-theme",name="Imported theme"}={}){
  if(!isRecord(source))throw new ThemeRefused("not-json");
  const colors=isRecord(source.colors)?source.colors:{},pick=(from,keys,behind)=>keys.map(key=>solidColour(from[key],behind)).find(Boolean)??null;
  const canvas=solidColour(source.canvas)??pick(colors,["editor.background","sideBar.background","canvas"]);if(!canvas)throw new ThemeRefused("no-background");
  const given=isRecord(source.roles)?source.roles:{},found=entries=>Object.fromEntries(entries.filter(([,colour])=>colour));
  const accent=solidColour(source.accent,canvas)??pick(colors,ACCENT,canvas);
  const made={light:"light",hcLight:"light",dark:"dark",hcDark:"dark"}[source.type],appearance=["light","dark"].includes(source.appearance)?source.appearance:made??(brightness(canvas)>.42?"light":"dark");
  return {
    id:String(id??source.id??"custom-theme"),name:String(source.name||source.label||name).trim().slice(0,80)||name,appearance,canvas,...(accent?{accent}:{}),
    colors:found(Object.entries(COLOURS).map(([key,keys])=>[key,solidColour(colors[key],canvas)??pick(colors,keys,canvas)])),
    roles:found(THEME_ROLES.map(role=>[role,solidColour(given[role],canvas)??pick(colors,ROLES[role]??[],canvas)])),
    code:codeColours(source,canvas),
    ...(isRecord(source.from)?{from:source.from}:{}),
  };
}
/** The theme a file's text holds. missing: the name of another file it builds on, of which nothing is here, or null. */
export function readTheme(text,{id,name}={}){
  let source;try{source=parseThemeJson(text)}catch{throw new ThemeRefused("not-json")}
  const theme=themeOf(source,{id,name});
  return {theme,missing:typeof source.include==="string"?source.include:null};
}
