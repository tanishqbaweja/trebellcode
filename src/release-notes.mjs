// The newest version of Trebell Code and what is new in it (docs/ui-spec/09-settings.md SETTINGS-ABOUT-01, S3-18), from the texts of the
// releases of the last year. They are published to a repository of their own (package.json build.publish), which the desktop's updater reads too.
const RELEASES="https://api.github.com/repos/tanishqbaweja/trebellcode-releases/releases?per_page=50";
const KEPT_MS=60*60_000,FRESH_MS=60_000,YEAR_MS=365*24*60*60_000,MOST=8;

const numbersOf=tag=>/^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(tag||""))?.slice(1).map(Number)??null;
const order=(left,right)=>left[0]-right[0]||left[1]-right[1]||left[2]-right[2];
const withoutMarks=text=>text.replace(/!?\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/(\*\*|__|`)/g,"").replace(/(^|\s)[*_]([^*_]+)[*_](?=[\s.,;:!?]|$)/g,"$1$2").replace(/\s+/g," ").trim();
const sentences=new Intl.Segmenter("en",{granularity:"sentence"});
const firstSentence=text=>[...sentences.segment(text)][0]?.segment.trim()??"";

/** The first sentence of each entry a release's text lists, but those on how to install it. */
export function whatIsNew(text){
  const items=[];let entry=null,install=false;
  const end=()=>{const words=entry===null?"":firstSentence(withoutMarks(entry));entry=null;if(words&&items.length<MOST)items.push(words)};
  for(const line of String(text||"").split(/\r?\n/)){
    const heading=/^#{1,6}\s+(.*?)\s*#*$/.exec(line),starts=/^[-*+]\s+(.*)$/.exec(line);
    if(heading){end();install=/^install and update$/i.test(heading[1])}
    else if(starts){end();if(!install)entry=starts[1]}
    // A line that is indented goes on with the entry, but for a list inside it, which says more than its first sentence.
    else if(/^\s*$/.test(line)||/^\s+[-*+]\s/.test(line))end();
    else if(entry!==null)entry+=" "+line.trim();
  }
  end();return items;
}

/** Answers what a look for a new version found. Releases read once are kept for an hour, or a minute where the person asks again. */
export function createReleaseCheck({current,fetchImpl,now=Date.now}){
  let kept=null,reading=null;
  async function read(){
    const response=await fetchImpl(RELEASES,{headers:{"User-Agent":"Trebell-Code/"+current},signal:AbortSignal.timeout(8000)}),body=await response.json().catch(()=>null);
    if(!response.ok){const detail=String(body?.message||"").trim();throw Object.assign(new Error(`GitHub release check failed (${response.status})${detail?": "+detail:""}`),{answered:true})}
    const releases=(Array.isArray(body)?body:[]).filter(item=>item&&!item.draft&&!item.prerelease&&numbersOf(item.tag_name))
      .map(item=>({numbers:numbersOf(item.tag_name),tag:item.tag_name,url:item.html_url||null,name:item.name||null,at:Date.parse(item.published_at||"")||0,items:whatIsNew(item.body)})).sort((left,right)=>order(right.numbers,left.numbers));
    return kept={atMs:now(),releases};
  }
  return async function check({fresh=false}={}){
    if(!kept||now()-kept.atMs>=(fresh?FRESH_MS:KEPT_MS)){reading??=read().finally(()=>{reading=null});await reading}
    const {atMs,releases}=kept,[newest]=releases,own=numbersOf(current),shown=({numbers,url,items})=>({version:numbers.join("."),url,items});
    return {
      current,latest:newest?.tag??null,url:newest?.url??null,name:newest?.name??null,checkedAtMs:atMs,
      yours:releases.find(release=>own&&order(release.numbers,own)===0)?.items??[],
      newer:releases.filter(release=>own&&order(release.numbers,own)>0&&atMs-release.at<YEAR_MS).map(shown),
    };
  };
}
