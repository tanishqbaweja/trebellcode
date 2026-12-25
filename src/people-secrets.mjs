// The shapes of keys, tokens and passwords in text only a person reads, by how each is written. secret-redactor.mjs puts a mark in their place
// in such text, and the new UI lays a bar over them while the person shares their screen (docs/ui-spec/09-settings.md SETTINGS-PRIVATE-01), so
// nothing here needs Node. What a model reads goes by shapes of its own (secret-redactor.mjs).

/** Trebell's one mark for a secret, and the one for an address that is itself the secret. */
export const MASK="[redacted]";
export const PAIRING_LINK_MARK="[redacted pairing link]";
export const SECRET_FLAGS=new Set(["--api-key","--token","--password","--secret","--credential"]);
/** What a shape does with a piece it takes, unless told otherwise: the mark stands in its place. */
const marked=(_piece,_at,mark=MASK)=>mark;

// ---- Web addresses ------------------------------------------------------------------------------------------------------
// RFC 3986 (appendix C) has text set an address off with white space, double quotes or angle brackets, and Markdown uses a
// backtick: an address runs from its http:// or https:// (any case, also inside a word) to the first of those. A scheme inside an
// address already read belongs to that address, so a link given as a parameter of another goes with the outer one, and a long
// run of schemes is read once.
const SCHEME_START=/https?:\/\//gi;
const ADDRESS_END=/[\s"<>`]/g;

// text with each web address in it passed to pick, which gives the text to show in its place, or null to keep it. ends, a global
// pattern, finds where an address ends: ADDRESS_END unless given.
export function replaceWebAddresses(text,pick,ends=ADDRESS_END,replaced=null){
  let shown="",copied=0,readTo=0;
  for(const scheme of text.matchAll(SCHEME_START)){
    if(scheme.index<readTo)continue;
    ends.lastIndex=scheme.index;
    readTo=ends.exec(text)?.index??text.length;
    const instead=pick(text.slice(scheme.index,readTo),scheme.index);
    if(instead==null)continue;
    replaced?.(scheme.index,readTo,instead);
    shown+=text.slice(copied,scheme.index)+instead;
    copied=readTo;
  }
  return copied?shown+text.slice(copied):text;
}

// A pairing link: an address whose path has a "pair" segment right before its "#", the one-time pairing code after the "#".
export const isPairingLink=address=>address.toLowerCase().includes("/pair#",address.indexOf("//")+2);

// ---- Credentials in text a person reads -----------------------------------------------------------------------------------
// Such text quotes files Native's tools read, so a credential is told from code by its shape and by how it is written, and only
// the credential's own characters become MASK: the field name, quotes, colon, blanks and scheme word stay as printed.

// The characters of a printed credential: RFC 9110's token68 and RFC 6750's b64token (letters, digits and - . _ ~ + /) with =, which
// is taken anywhere because some tokens join padded parts. CREDENTIAL_AT reads one such word where it is asked to.
const CREDENTIAL_AT=/[A-Za-z0-9._~+\/=-]+/y;
const ONE_CREDENTIAL_WORD=/^[A-Za-z0-9._~+\/=-]+$/;
function wordAt(text,at){
  CREDENTIAL_AT.lastIndex=at;
  return CREDENTIAL_AT.exec(text)?.[0]??"";
}

// A JSON Web Token in compact form (RFC 7519, RFC 7515 and RFC 7516): three or five base64url parts joined by dots, the first a JSON
// header, which base64url writes as eyJ.
function isJsonWebToken(word){
  if(!word.startsWith("eyJ"))return false;
  const parts=word.split(".");
  return (parts.length===3||parts.length===5)&&parts.every(part=>/^[\w-]*$/.test(part))&&parts[1]!=="";
}

// Random text that a person or a program could be holding as a credential: a JWT, or a dotless word holding letters and digits that
// is at least `shortest` long. A dotted word that is not a JWT is a member chain (request.headers.authorization) and never one.
function looksIssued(word,shortest){
  if(isJsonWebToken(word))return true;
  return !word.includes(".")&&word.length>=shortest&&/\d/.test(word)&&/[a-z]/i.test(word);
}

// Where a credential stands decides how short it may be. On a header line (RFC 9112 section 5) Trebell's tests hide values of 8;
// a value written as a string in code or JSON is where tests and documentation put short placeholders such as "invalid" or "tobi",
// while every documented API key family is longer than 16.
const SHORTEST_ON_HEADER_LINE=8;
const SHORTEST_IN_STRING=16;

// A Basic credential is the base64 of user-id ":" password (RFC 7617 section 2), padded as RFC 4648 section 4 asks.
function isBasicCredential(word){
  return word.length%4===0&&/^[A-Za-z0-9+\/]+={0,2}$/.test(word)&&atob(word).includes(":");
}

// An auth-param list (RFC 9110 section 11.4) rather than one token68: a name, =, then a value or a quoted string. Digest, OAuth 1.0
// and AWS Signature Version 4 send their credentials this way; it stays as printed.
function startsAuthParams(word,after){
  const named=/^[A-Za-z][\w-]*=/.exec(word);
  if(!named)return false;
  const value=word.slice(named[0].length);
  return value?!value.startsWith("="):after==='"';
}

// Values a credential never starts with: a variable, a placeholder, a template, a list or a mark.
const NOT_A_VALUE=/^[$%<{[(`]/;

// The authentication schemes an Authorization or Proxy-Authorization value may start with: the IANA HTTP Authentication Scheme
// registry, Microsoft's NTLM, the "token" scheme of GitHub, Gitea and Forgejo, and AWS Signature Version 4, in any case.
const AUTH_SCHEME_WORDS=new Set([
  "basic","bearer","concealed","digest","dpop","gnap","hoba","mutual","negotiate","oauth","privatetoken","scram-sha-1","scram-sha-256",
  "vapid","ntlm","token","aws4-hmac-sha256",
]);

// Header fields that carry a credential, any case (RFC 9110 section 5.1). A scheme field holds a scheme word, then the credential
// (RFC 9110 sections 11.6.2 and 11.7.2); a key field holds the key itself: Anthropic's x-api-key, Google's x-goog-api-key and
// GitLab's PRIVATE-TOKEN.
const FIELD_HOLDS=new Map([
  ["authorization","scheme"],["proxy-authorization","scheme"],["x-api-key","key"],["x-goog-api-key","key"],["private-token","key"],
]);
const CREDENTIAL_FIELD=/\b(?:(?:proxy-)?authorization|x-(?:goog-)?api-key|private-token)/gi;
const QUOTED_AT={'"':/"([^"\n]*)"/y,"'":/'([^'\n]*)'/y};
const SCHEME_THEN_WORD=/^([A-Za-z][\w-]*)[ \t]+([A-Za-z0-9._~+\/=-]+)$/;

// Where the credential of the field named at `at` lies, as [start, end), or null when the field holds none: see the four ways a
// field and its value are written below.
function fieldCredential(text,at,name){
  let next=at+name.length;
  const nameQuoted=text[next]==='"'||text[next]==="'";
  if(nameQuoted)next++;
  next=skipBlanks(text,next);
  if(text[next]!==":")return null;
  next=skipBlanks(text,next+1);
  const holds=FIELD_HOLDS.get(name.toLowerCase());
  // 1. The value is a string: judged by its shape whatever the name, since code and JSON write placeholders here.
  const quoted=QUOTED_AT[text[next]];
  if(quoted){
    quoted.lastIndex=next;
    const string=quoted.exec(text)?.[1];
    return string===undefined?null:credentialInString(string,next+1,holds);
  }
  // 2. A name in quotes before a bare value: a JSON or code key whose value is a variable, a call or a formatted string.
  if(nameQuoted)return null;
  // 3. A bare key field and value: a header line or YAML (code cannot write these names bare). The key runs to white space, a quote
  // or one of , ; ) ] }.
  if(holds==="key"){
    const key=/[^\s"'`,;)\]}]+/y;
    key.lastIndex=next;
    const value=key.exec(text)?.[0];
    return value&&!NOT_A_VALUE.test(value)?[next,next+value.length]:null;
  }
  // 4. A bare scheme field and value. After a scheme word, the next word on the line is the credential, as a header line sends it
  // (see schemeCredential). Without a scheme word only a JWT goes: a typed declaration (authorization: Uint8Array in TypeScript,
  // authorization: Base64Str in pydantic) is written the same way as a bare token would be, and is far more common.
  const first=wordAt(text,next);
  if(!first)return null;
  if(AUTH_SCHEME_WORDS.has(first.toLowerCase())){
    const start=skipBlanks(text,next+first.length);
    const credential=start>next+first.length?wordAt(text,start):"";
    const end=start+credential.length;
    if(!schemeCredential(first,credential)||startsAuthParams(credential,text[end])||"([{".includes(text[end]||"\n"))return null;
    return [start,end];
  }
  return isJsonWebToken(first)?[next,next+first.length]:null;
}

// Whether the word after a scheme word on a bare header line is a credential. After Basic or Bearer any word with a letter or a
// digit is. After the other schemes, which documentation more often shows with a placeholder in capitals (Authorization: token
// OAUTH-TOKEN), only a word with a digit, or with small and capital letters both, as random text has.
function schemeCredential(scheme,word){
  if(!/[A-Za-z0-9]/.test(word))return false;
  if(/^(?:basic|bearer)$/i.test(scheme))return true;
  return /\d/.test(word)||(/[a-z]/.test(word)&&/[A-Z]/.test(word));
}

// The credential inside a field's string value that starts at `start`: after a scheme word, the word that follows, a Basic one when
// it decodes to user:pass and any other when it looks issued; without a scheme, the whole string when it is one word that does.
function credentialInString(string,start,holds){
  const schemed=holds==="scheme"?SCHEME_THEN_WORD.exec(string):null;
  if(schemed&&AUTH_SCHEME_WORDS.has(schemed[1].toLowerCase())){
    const word=schemed[2];
    const taken=schemed[1].toLowerCase()==="basic"?isBasicCredential(word):looksIssued(word,SHORTEST_IN_STRING);
    return taken?[start+string.length-word.length,start+string.length]:null;
  }
  return ONE_CREDENTIAL_WORD.test(string)&&looksIssued(string,SHORTEST_IN_STRING)?[start,start+string.length]:null;
}

function skipBlanks(text,at){
  while(text[at]===" "||text[at]==="\t")at++;
  return at;
}

// text with the credential of each header field in it as MASK. A field found inside a credential already taken is not read again.
function hideFieldCredentials(text,hide=marked){
  let shown="",copied=0;
  for(const field of text.matchAll(CREDENTIAL_FIELD)){
    if(field.index<copied)continue;
    const span=fieldCredential(text,field.index,field[0]);
    if(!span)continue;
    shown+=text.slice(copied,span[0])+hide(text.slice(...span),span[0]);
    copied=span[1];
  }
  return copied?shown+text.slice(copied):text;
}

// A Bearer token wherever it is printed (RFC 6750 section 2.1): the word bearer, white space, then the token. On the same line any
// word goes, as the scheme says the token follows. Across a line break only a word that looks issued goes, so a comment marker or a
// key on the next line (an OpenAPI bearerFormat: JWT) stays.
const BEARER_THEN_WORD=/\bbearer(\s+)([A-Za-z0-9._~+\/=-]+)/gi;
function hideBearerTokens(text,hide=marked){
  return text.replace(BEARER_THEN_WORD,(whole,gap,word,at)=>{
    if(gap.includes("\n")&&!looksIssued(word,SHORTEST_ON_HEADER_LINE))return whole;
    return whole.slice(0,whole.length-word.length)+hide(word,at+whole.length-word.length);
  });
}

// ---- Issued tokens --------------------------------------------------------------------------------------------------------
// Tokens told by the prefix their issuer documents, each starting a word, prefix case as the issuer writes it. One search for all,
// so a token that runs into another goes whole, once.
const ISSUED_FAMILIES=[
  // GitHub: the two kinds of token a person makes and pastes, ghp_ personal access tokens (classic) and github_pat_ fine-grained
  // ones. GitHub writes the part after ghp_ in base62, letters and digits only, so a ghp_ word that goes on with _ is a name. The
  // tokens GitHub issues to programs (gho_, ghu_, ghs_, ghr_) stay as printed, as 2.1.2 left them: names in code such as ghs_count
  // or gho_users start the same way. No length is fixed.
  String.raw`ghp_[A-Za-z0-9]+(?!\w)`,
  String.raw`github_pat_\w+`,
  // Secret API keys that start sk-, as OpenAI (sk-proj-, sk-svcacct-, sk-admin-) and Anthropic (sk-ant-api03-, sk-ant-oat01-) issue
  // them: sk-, then letters, digits and - ending in a letter or a digit, where the word ends. A run that goes on with _ is left:
  // the keys' alphabet has _, but code has far more names like that (scikit-learn's CSS class sk-toggleable__label). How short
  // the run may be is SK_KEY_SHORTEST below.
  String.raw`sk-[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?!\w)`,
  // Slack: xoxb- bot, xoxp- user, xapp- app-level and xwfp- workflow tokens, each also after xoxe. once rotated; xoxe- refresh tokens;
  // the legacy xoxa-, xoxr- and xoxs-. Then letters, digits and -. Slack's examples write a number and a hyphen right after the
  // prefix (xoxp-111-222-333-d6bc76, and xapp-1-123 in its Socket Mode guide); xapp- and xwfp- are asked for that, since they
  // also start everyday names such as xapp-settings.json.
  String.raw`(?:xoxe\.)?(?:xox[bpars]-|(?:xapp|xwfp)-\d+-)[A-Za-z0-9-]+`,
  String.raw`xoxe-[A-Za-z0-9-]+`,
  // Slack's browser tokens, the xoxc- client token and the xoxd- d cookie, whole with the percent escapes a cookie is written with.
  String.raw`xox[cd]-(?:[A-Za-z0-9-]|%[0-9A-Fa-f]{2})+`,
];
const ISSUED_TOKEN_WORD=new RegExp(String.raw`\b(?:${ISSUED_FAMILIES.join("|")})`,"g");
// The fewest characters after sk- that make a key: 9, as many as Anthropic's own prefix has after it (ant-api03, ant-oat01), so a
// documented key goes at least to the end of its prefix; a shorter word (sk-learn) is a name. A key's characters also hold a
// digit (Anthropic's prefixes do, and random text of that length nearly always does), where names in code such as scikit-learn's
// sk-hidden--visually and sk-estimator-doc-link hold none.
const SK_KEY_SHORTEST=9;
const isSkKey=word=>word.length-3>=SK_KEY_SHORTEST&&/[0-9]/.test(word.slice(3));
// An sk- key whose run goes on with _ (Anthropic's sk-ant-api03- keys and OpenAI's sk-proj- keys are written in base64url, whose
// alphabet has _ and -, and most of them hold an _), for text only a person reads: the whole word goes when it is as long as a key,
// 32 or more letters, digits, - and _ after sk-, with a digit, a capital and a small letter among them, as random text that long
// nearly always has. Names in code such as scikit-learn's sk-toggleable__label hold no digit and no capital. A shorter word keeps
// the rule above, which stops at the last hyphen before the _. The word runs to the end of its letters, digits, - and _, less the
// hyphens at its end (a dash after it in a sentence), so a key whose last character is _ (one in 64 of them) goes whole too.
const SK_WORD_WITH_UNDERSCORE=/\bsk-[A-Za-z0-9_-]*[A-Za-z0-9_]/g;
const isUnderscoreSkKey=word=>word.includes("_")&&word.length-3>=32&&/[0-9]/.test(word)&&/[A-Z]/.test(word.slice(3))&&/[a-z]/.test(word.slice(3));
const hideUnderscoreSkKeys=(text,hide=marked)=>text.replace(SK_WORD_WITH_UNDERSCORE,(word,at)=>isUnderscoreSkKey(word)?hide(word,at):word);

// ---- Secrets written as a name and a value, and secret flags --------------------------------------------------------------
// A secret written as a name and a value: the name as a word (api key, or access, refresh or auth token, with _, - or nothing
// between the words; password; secret; credential; any case), = or : with white space around it or not, then the value up to
// white space, a comma or a semicolon. The name and the sign stay.
export const NAMED_SECRET=/\b(api[-_]?key|(?:access|refresh|auth)[-_]?token|password|secret|credential)\b(\s*[=:]\s*)[^\s,;]+/gi;

// A secret's command-line flag (SECRET_FLAGS, any case; they hold only letters and hyphens, which a pattern takes as written),
// the white space after it, then its value: the value goes.
export const FLAG_VALUE=new RegExp(`(${[...SECRET_FLAGS].join("|")})(\\s+)\\S+`,"gi");

// The user information of an address (RFC 3986: scheme://user:password@host): what lies between :// and the first @, with no white
// space or / in it, when a scheme ends right at the :// (a letter, then at most 31 letters, digits, +, . or -). Each :// found looks
// back for its scheme, so a long run of letters is never searched again from each of them.
export const ADDRESS_USER=/:\/\/(?<=[a-z][a-z\d+.-]{0,31}:\/\/)[^\s\/@]+@/gi;

// The shapes for text only a person reads, each on the text the one before left. A pairing link goes whole before a token in it
// could go alone. Header fields come before Bearer tokens, so a field's scheme is read as printed, and both before the issued
// tokens and the name=value form, which could take part of them. An sk- key with _ in it goes whole before the issued tokens' rule
// could take only its start.
export const PEOPLE_SHAPES=[
  (text,hide=marked)=>replaceWebAddresses(text,(address,at)=>isPairingLink(address)?hide(address,at,PAIRING_LINK_MARK):null),
  (text,hide=marked)=>text.replace(ADDRESS_USER,(whole,at)=>"://"+hide(whole.slice(3,-1),at+3)+"@"),
  hideFieldCredentials,
  hideBearerTokens,
  hideUnderscoreSkKeys,
  (text,hide=marked)=>text.replace(ISSUED_TOKEN_WORD,(word,at)=>word.startsWith("sk-")&&!isSkKey(word)?word:hide(word,at)),
  (text,hide=marked)=>text.replace(NAMED_SECRET,(whole,name,sign,at)=>{const before=name.length+sign.length;return name+sign+hide(whole.slice(before),at+before)}),
  (text,hide=marked)=>text.replace(FLAG_VALUE,(whole,flag,gap,at)=>{const before=flag.length+gap.length;return flag+gap+hide(whole.slice(before),at+before)}),
];

// What stands in the place of a piece while the others are looked for: as long as the piece was, and part of none.
const FILLER="\uE000";
/** Where the shapes above find something in a text, as {start, end}, for a window that covers it and leaves the text as it is. */
export function secretsIn(text){
  const found=[];
  PEOPLE_SHAPES.reduce((shown,shape)=>shape(shown,(piece,at)=>{found.push({start:at,end:at+piece.length});return FILLER.repeat(piece.length)}),text);
  return found.filter(({start,end})=>end>start).sort((left,right)=>left.start-right.start);
}
