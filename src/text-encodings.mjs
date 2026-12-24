// Text in the encodings a person's files come in: UTF-8, and the UTF-16 some Windows programs save as "Unicode".

const UTF8=new TextDecoder("utf-8",{fatal:true}),UTF16={le:new TextDecoder("utf-16le",{fatal:true}),be:new TextDecoder("utf-16be",{fatal:true})};
// How much of a file without a byte order mark is looked at to tell UTF-16 from binary data.
const SAMPLE=4096;

// Which half of each pair of bytes is zero, as in the Latin letters, digits and spaces of UTF-16 text, or null for neither.
function utf16Order(bytes){
  if(bytes[0]===0xff&&bytes[1]===0xfe)return "le";
  if(bytes[0]===0xfe&&bytes[1]===0xff)return "be";
  const end=Math.min(bytes.length,SAMPLE)&~1;if(end<4)return null;
  let first=0,second=0;for(let at=0;at<end;at+=2){if(bytes[at]===0)first++;if(bytes[at+1]===0)second++}
  const pairs=end/2,most=.4*pairs,few=.02*pairs;
  return second>=most&&first<=few?"le":first>=most&&second<=few?"be":null;
}
const HELD_BY_NO_TEXT=/[\u0000-\u0008\u000e-\u001a\u001c-\u001f]/;

/** The text of a file saved as UTF-16, its byte order mark left out, or null for any other file. */
export function utf16Text(bytes){
  if(bytes.length%2)return null;
  const order=utf16Order(bytes);if(!order)return null;
  try{const text=UTF16[order].decode(bytes);return HELD_BY_NO_TEXT.test(text)?null:text}catch{return null}
}
/** The text of a file saved as UTF-8 or UTF-16, or null when it holds anything else. nul: a NUL in UTF-8 is text too. */
export function fileText(bytes,{nul=false}={}){
  const wide=utf16Text(bytes);if(wide!==null)return wide;
  try{const text=UTF8.decode(bytes);return nul||!text.includes("\0")?text:null}catch{return null}
}
