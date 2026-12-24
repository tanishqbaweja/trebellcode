// What in a text belongs to a person and not to others: addresses of mail and network. The facts for a report leave them out
// (src/report-text.mjs), and the window lays its bars over them (SETTINGS-PRIVATE-01), so nothing here needs Node.

/** This computer's own, which tell nothing of anybody. */
const OWN=new Set(["127.0.0.1","0.0.0.0","::1","::"]);
const MAIL=/[\p{L}\p{N}._%+-]+@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}/gu;
// Four numbers with points: an address only when none is over 255 and no v or fifth number makes it a version.
const FOUR=/(?<![\w.])(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?![\w.]*\d|\w)/g;
const HARDWARE=/(?<![\w:-])(?:[\da-f]{2}([:-]))(?:[\da-f]{2}\1){4}[\da-f]{2}(?![\w:-])/gi;
const SIX=/(?<![\w:.])(?:[\da-f]{0,4}:){2,7}[\da-f]{0,4}(?:%\w+)?(?![\w:])/gi;

// A time (14:02:33) and a name in code (std::vector) are written with colons too: an IPv6 address has a digit, and an empty group, a letter
// among more than three groups, or eight groups.
const isSix=text=>{const [address]=text.split("%"),groups=address.split(":");return /\d/.test(address)&&(address.includes("::")||/[a-f]/i.test(address)&&groups.length>3||groups.length===8)};

/** Each piece of those kinds, by where it stands: {start, end, kind}, in their order and never one inside another. */
export function addressesIn(text){
  const found=[],take=(kind,pattern,real=()=>true)=>{
    for(const match of text.matchAll(pattern)){const start=match.index,end=start+match[0].length;if(!OWN.has(match[0])&&real(match)&&!found.some(each=>start<each.end&&end>each.start))found.push({start,end,kind})}
  };
  take("mail",MAIL);take("network",HARDWARE);take("network",FOUR,([,...parts])=>parts.every(part=>Number(part)<=255));take("network",SIX,([address])=>isSix(address));
  return found.sort((left,right)=>left.start-right.start);
}
