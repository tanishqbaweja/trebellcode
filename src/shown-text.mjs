// Text a person decides on, shown so that nothing in it hides (docs/ui-spec/05-requests.md REQUEST-APPROVAL-01): each character that a screen
// does not draw, or that changes how the rest of the line reads, stands as its name, and a very long text as its start and its end with how
// much lies between them.

// Control characters, line separators, marks that turn the reading direction, blanks with no width and blanks that are no space, fillers
// that draw nothing, and the characters Unicode keeps for tags. A tab and a line's end are what they look like.
// eslint-disable-next-line no-control-regex
const UNDRAWN=/[\u0000-\u0008\u000b-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028-\u202f\u205f-\u206f\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffb]|[\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/u;
// What turns the direction or controls a terminal: the only ones named in words, where a joiner between letters is the language's own.
// eslint-disable-next-line no-control-regex
const TURNS=/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]|[\u{e0000}-\u{e0fff}]/u;
// An emoji keeps the joiners and the style mark that it is made of.
const EMOJI=/\p{Extended_Pictographic}(?:[\ufe0f\u{1f3fb}-\u{1f3ff}]|\u200d(?=\p{Extended_Pictographic}))*/u;
const NAMES=new Map(Object.entries({
  "0000":"null","0007":"bell","0008":"backspace","000D":"carriage return","001B":"escape","00A0":"no-break space","00AD":"soft hyphen","061C":"Arabic letter mark",
  "200B":"zero-width space","200C":"zero-width non-joiner","200D":"zero-width joiner","200E":"left-to-right mark","200F":"right-to-left mark",
  2028:"line separator",2029:"paragraph separator","202A":"left-to-right embedding","202B":"right-to-left embedding","202C":"end of a direction change","202D":"left-to-right override","202E":"right-to-left override",
  2060:"word joiner",2066:"left-to-right isolate",2067:"right-to-left isolate",2068:"first strong isolate",2069:"end of an isolate",3000:"wide space",3164:"Hangul filler",FEFF:"zero-width no-break space",
}));
function named(character){
  const code=character.codePointAt(0),hex=code.toString(16).toUpperCase().padStart(4,"0");
  const name=NAMES.get(hex)??(code<0x20||code>=0x7f&&code<0xa0?"control character":code>=0xe0000?"tag character":code>=0xfe00&&code<=0xfe0f?"style mark":/\s/.test(character)?"unusual space":"character that is not drawn");
  return {hidden:name,code:"U+"+hex};
}
// The text as runs of what is drawn and the characters that are not.
function partsOf(text,undrawn){
  const parts=[],find=new RegExp(`${EMOJI.source}|(${undrawn.source})`,"gu");let from=0;
  for(const match of text.matchAll(find)){
    if(match[1]===undefined)continue;
    if(match.index>from)parts.push(text.slice(from,match.index));
    parts.push(named(match[1]));from=match.index+match[1].length;
  }
  if(from<text.length||!parts.length)parts.push(text.slice(from));
  return parts;
}
const joined=parts=>parts.map(part=>typeof part==="string"?part:part.hidden?`[${part.code} ${part.hidden}]`:`[${counted(part.between)} between]`).join("");
const counted=count=>`${count.toLocaleString("en-US")} more character${count===1?"":"s"}`;
const lineEnds=value=>String(value??"").replace(/\r\n/g,"\n");

/** Words for the person, with the characters that turn their direction named. */
export const plainWords=value=>joined(partsOf(lineEnds(value),TURNS));
/** A text to run or a path, with every character a screen does not draw named. */
export const plainText=value=>joined(partsOf(lineEnds(value),UNDRAWN));

// From how many characters on a command shows as its start and its end, which then fit a card without scrolling, and how much of one goes
// to a window at all.
const LONG=2400,START=600,END=280,MOST=200_000;
/**
 * A command as a card shows it: text, the whole of it with those characters named (what a window without parts shows, up to MOST
 * characters), and parts, how a window draws it: runs of text, {hidden, code} for a character that is not drawn, and {between} for how
 * many characters lie between the start and the end it shows. parts is null when the text is its own drawing.
 */
export function shownCommand(value){
  const whole=lineEnds(value),between=whole.length>MOST?whole.length-MOST:0,sent=between?[...partsOf(whole.slice(0,MOST-END),UNDRAWN),{between},...partsOf(whole.slice(-END),UNDRAWN)]:partsOf(whole,UNDRAWN);
  const parts=whole.length>LONG?[...partsOf(cutEnd(whole.slice(0,START)),UNDRAWN),{between:whole.length-START-END},...partsOf(whole.slice(-END),UNDRAWN)]:sent;
  return {text:joined(sent),parts:parts.length===1&&typeof parts[0]==="string"?null:parts};
}
// A pair of code units that makes one character is not cut in two.
const cutEnd=text=>/[\ud800-\udbff]$/.test(text)?text.slice(0,-1):text;
