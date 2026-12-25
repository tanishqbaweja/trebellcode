import { secretsIn } from "./people-secrets.mjs";

// What in a text belongs to a person and not to others: addresses of mail and network, keys, and sums of money. The facts for a report leave
// the addresses out (src/report-text.mjs), and the window lays its bars over all of them (SETTINGS-PRIVATE-01), so nothing here needs Node.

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

const SIGNS="$€£¥₹₩₽₺₫₪₱฿₴₦",CODES="USD|EUR|GBP|INR|JPY|CNY|AUD|CAD|CHF|SEK|NOK|DKK|PLN|CZK|HUF|RUB|TRY|BRL|MXN|ZAR|KRW|SGD|HKD|TWD|NZD|AED|SAR|ILS|THB|IDR|MYR|PHP|VND|UAH|NGN",AMOUNT="\\d(?:[\\d.,'\u2019]*\\d)?(?:\\s?(?:k|K|M|bn|B)(?![\\p{L}\\p{N}]))?";
// A sign or a currency's letters before the number, or after it.
const MONEY=new RegExp(`(?<![\\p{L}\\p{N}])(?:(?:US|CA|AU|HK|NZ|S|R)?[${SIGNS}]|(?:${CODES}))\\s?[-\u2212]?${AMOUNT}|(?<![\\p{L}\\p{N}.,])${AMOUNT}\\s?(?:[${SIGNS}]|(?:${CODES})(?![\\p{L}\\p{N}]))`,"gu");
/** $1 and $12 in code stand for what a pattern found or a command was given. */
const NO_SUM=/^\$\d{1,2}$/;

/** Every piece of a text that others should not read, by where it stands: {start, end, kind: "key", "mail", "network" or "money"}. code: the text is code or a program's output. */
export function privateIn(text,{code=false}={}){
  const found=secretsIn(text).map(({start,end})=>({start,end,kind:"key"})),free=({start,end})=>!found.some(each=>start<each.end&&end>each.start);
  for(const piece of addressesIn(text))if(free(piece))found.push(piece);
  for(const match of text.matchAll(MONEY)){const piece={start:match.index,end:match.index+match[0].length,kind:"money"};if(!(code&&NO_SUM.test(match[0]))&&free(piece))found.push(piece)}
  return found.sort((left,right)=>left.start-right.start);
}
