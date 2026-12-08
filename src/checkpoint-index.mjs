import { isUtf8 } from "node:buffer";

// ---- The index files a file checkpoint's capture reads and writes (git's gitformat-index): "DIRC", the version (2, 3 or 4) and the
// count of entries; then each entry: the times, device, inode, mode, ids and size git compares a file with (40 bytes), its object id,
// its flags (assume-unchanged, extended, stage, name length) and, when extended (version 3 and later), a second set (skip-worktree,
// intent-to-add), then its name, in versions 2 and 3 whole and padded with NULs to 8 bytes, in version 4 as how much of the name before it
// to drop (git's varint) and what to add; then extensions (a name, a length and the data); then a checksum of everything before it. git
// checks that checksum only in git fsck (since 2.13), and from 2.40 one of zeros says none was made (index.skipHash), so an index
// written here ends in zeros instead of hashing tens of megabytes on the server's thread. Every walk here reads offsets and flags in
// place, never a copy of an entry, and lets the server's other work run every so many entries (WALK_SLICE, LOOKUP_SLICE), so an index
// of 500,000 entries holds the server's thread for a few milliseconds at a time.
export const ASSUME_UNCHANGED=0x8000,EXTENDED=0x4000,STAGE=0x3000,SKIP_WORKTREE=0x4000,INTENT_TO_ADD=0x2000;
// A walk that only reads offsets lets other work run every WALK_SLICE entries, one that looks names up every LOOKUP_SLICE.
const WALK_SLICE=0x7fff,LOOKUP_SLICE=0x7ff,FIXED=40;
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));
const NUL=Buffer.alloc(1);

// The entries of an index of any version, each read for its flags only: whether one is a folder (a sparse index's), the place and flags
// of each flagged assume-unchanged or skip-worktree, its extensions, and its hash size, found by trying both and trusting only a walk that
// ends exactly at the checksum. null for an index it cannot read so.
async function walkIndex(buffer){
  if(buffer.length<12||buffer.toString("latin1",0,4)!=="DIRC")return null;
  const version=buffer.readUInt32BE(4),count=buffer.readUInt32BE(8);
  if(version<2||version>4)return null;
  for(const hashSize of [20,32]){
    const flagged=[];let offset=12,folders=false,whole=true;
    for(let index=0;index<count;index++){
      if((index&WALK_SLICE)===WALK_SLICE)await nextTurn();
      const flagsAt=offset+FIXED+hashSize;if(flagsAt+2>buffer.length){whole=false;break}
      const flags=buffer.readUInt16BE(flagsAt);let at=flagsAt+2,ext=0,extAt=-1;
      if((buffer.readUInt32BE(offset+24)&0o170000)===0o040000)folders=true;
      if(flags&EXTENDED){if(version<3||at+2>buffer.length){whole=false;break}ext=buffer.readUInt16BE(at);extAt=at;at+=2}
      if(flags&ASSUME_UNCHANGED||ext&SKIP_WORKTREE)flagged.push({at:offset,flagsAt,extAt,flags,ext});
      if(version===4){
        while(at<buffer.length&&buffer[at]&0x80)at++;
        const end=buffer.indexOf(0,at+1);if(end<0){whole=false;break}
        offset=end+1;
      }else{
        const length=flags&0xfff,end=length<0xfff?at+length:buffer.indexOf(0,at);if(end<0||end>=buffer.length){whole=false;break}
        offset+=(end-offset+8)&~7;
      }
    }
    if(!whole)continue;
    const extensions=readExtensions(buffer,offset,hashSize);
    if(extensions)return {version,hashSize,count,flagged,folders,entriesEnd:offset,extensions};
  }
  return null;
}
function readExtensions(buffer,offset,hashSize){
  const extensions=[],end=buffer.length-hashSize;
  while(offset+8<=end){
    const next=offset+8+buffer.readUInt32BE(offset+4);if(next>end)return null;
    extensions.push({name:buffer.toString("latin1",offset,offset+4),at:offset,end:next});offset=next;
  }
  return offset===end?extensions:null;
}

// A copy of the repository's own index can seed a checkpoint's: read-tree --reset HEAD over it gives the same entries as a fresh read
// of HEAD but keeps the stat data of files whose content matches, so add -A hashes only the files that changed instead of every file.
// It seeds only where that gives the tree a fresh read of HEAD and add -A gives (null otherwise, for the fresh read, which reads every
// file): a split or sparse index points at other files, and an entry flagged assume-unchanged, or skip-worktree outside a sparse
// checkout (sparse(), asked only of an index with such an entry), keeps add -A from reading a file even when it changed. A sparse
// checkout's skip-worktree entries are the files it leaves out, which add -A leaves as HEAD has them with the flag or without it, so
// such an index seeds the capture.
export async function seedIndex(buffer,sparse){
  const walk=await walkIndex(buffer);
  if(!walk||walk.folders||walk.extensions.some(item=>item.name==="link"||item.name==="sdir"))return null;
  if(walk.flagged.some(entry=>entry.flags&ASSUME_UNCHANGED))return null;
  if(walk.flagged.length&&!await sparse())return null;
  return buffer;
}

// Where each entry of a version 2 or 3 index is (at, and its name from nameStart to nameEnd), in typed arrays rather than an object an
// entry; null for any other index (a capture's index of version 4 is written again as version 2 by git before it is read here).
export async function entryTable(buffer){
  if(buffer.length<12||buffer.toString("latin1",0,4)!=="DIRC")return null;
  const version=buffer.readUInt32BE(4),count=buffer.readUInt32BE(8);
  if(version!==2&&version!==3)return null;
  const at=new Int32Array(count),nameStart=new Int32Array(count),nameEnd=new Int32Array(count);
  for(const hashSize of [20,32]){
    let offset=12,whole=true;
    for(let index=0;index<count;index++){
      if((index&WALK_SLICE)===WALK_SLICE)await nextTurn();
      const flagsAt=offset+FIXED+hashSize;if(flagsAt+2>buffer.length){whole=false;break}
      const flags=buffer.readUInt16BE(flagsAt);let start=flagsAt+2;
      if(flags&EXTENDED){if(version<3){whole=false;break}start+=2}
      const length=flags&0xfff,end=length<0xfff?start+length:buffer.indexOf(0,start);
      if(end<0||end>=buffer.length){whole=false;break}
      at[index]=offset;nameStart[index]=start;nameEnd[index]=end;offset+=(end-offset+8)&~7;
    }
    if(!whole)continue;
    const extensions=readExtensions(buffer,offset,hashSize);
    if(extensions)return {buffer,version,hashSize,count,at,nameStart,nameEnd,entriesEnd:offset,extensions};
  }
  return null;
}
// The tree an index names whole in git's cache tree (the extension TREE), as read-tree leaves the index it writes from one tree: that
// tree. The root's record comes first: an empty path and a NUL, how many entries it covers, a space, how many subtrees it has and a
// newline, then its object id (none where the count is -1, a root git must write again). null for an index without one, or whose root
// does not cover every entry.
export function wholeTree(table){
  const tree=table.extensions.find(item=>item.name==="TREE");if(!tree)return null;
  const data=table.buffer.subarray(tree.at+8,tree.end),line=data.indexOf(0x0a);
  if(data[0]!==0||line<0||line+1+table.hashSize>data.length)return null;
  const [covered,subtrees]=data.toString("latin1",1,line).split(" ");
  if(!/^\d+$/.test(covered)||!/^\d+$/.test(subtrees||"")||Number(covered)!==table.count)return null;
  return data.toString("hex",line+1,line+1+table.hashSize);
}
// Whether the repository's own index (index) holds what the index read-tree made from HEAD (tracked) holds, so that the tree of what was
// staged is HEAD's: the same names in the same order, each of stage 0, not intent-to-add, with the same mode and object id. The flags
// that leave a tree as it is (assume-unchanged, skip-worktree) and the stat data are not compared. A split or sparse index (link, sdir)
// holds entries elsewhere or a folder in one, so it is never the same here.
export async function sameEntries(index,tracked){
  if(!index||!tracked||index.count!==tracked.count||index.hashSize!==tracked.hashSize)return false;
  if(index.extensions.some(item=>item.name==="link"||item.name==="sdir"))return false;
  const plain=(table,entry)=>{
    const flags=flagsOf(table,entry);if(flags&STAGE)return false;
    return !(flags&EXTENDED&&table.buffer.readUInt16BE(table.at[entry]+FIXED+table.hashSize+2)&INTENT_TO_ADD);
  };
  for(let entry=0;entry<index.count;entry++){
    if((entry&LOOKUP_SLICE)===LOOKUP_SLICE)await nextTurn();
    if(compareName(tracked,entry,index.buffer,index.nameStart[entry],index.nameEnd[entry])!==0)return false;
    const mine=index.at[entry],theirs=tracked.at[entry];
    if(index.buffer.readUInt32BE(mine+24)!==tracked.buffer.readUInt32BE(theirs+24))return false;
    if(index.buffer.compare(tracked.buffer,theirs+FIXED,theirs+FIXED+tracked.hashSize,mine+FIXED,mine+FIXED+index.hashSize)!==0)return false;
    if(!plain(index,entry)||!plain(tracked,entry))return false;
  }
  return true;
}
const entryEnd=(table,index)=>index+1<table.count?table.at[index+1]:table.entriesEnd;
const flagsOf=(table,index)=>table.buffer.readUInt16BE(table.at[index]+FIXED+table.hashSize);
export const entryName=(table,index)=>table.buffer.subarray(table.nameStart[index],table.nameEnd[index]);
// Entry index's name against the bytes key[start..end), in git's order (bytes compared as unsigned, a shorter name first).
const compareName=(table,index,key,start,end)=>table.buffer.compare(key,start,end,table.nameStart[index],table.nameEnd[index]);
// The first entry from from on whose name is not before key[start..end): galloping from from, then halving.
function firstFrom(table,key,start,end,from=0){
  let low=from,high=table.count;
  for(let step=1;low<high;step*=2){
    const probe=Math.min(low+step-1,high-1);
    if(compareName(table,probe,key,start,end)<0)low=probe+1;else{high=probe;break}
  }
  while(low<high){const middle=(low+high)>>>1;if(compareName(table,middle,key,start,end)<0)low=middle+1;else high=middle}
  return low;
}
const holds=(table,index,key,start,end)=>index<table.count&&compareName(table,index,key,start,end)===0;

// The entries of the last capture's untracked files (last) that the index being made (current, which read-tree just wrote from HEAD)
// can take on, each with the place in current it goes before (at): a file or link of stage 0 with no second set of flags (skip-worktree,
// intent-to-add) and a UTF-8 name (add -A takes any other), which current lacks, with no folder of it a file in current and no file in
// current inside it (one name cannot be both). One pass over last in git's order, each name looked for in current from where the one
// before it went; a folder's answer is kept for the names after it in that folder.
export async function carryCandidates(current,last){
  if(current.hashSize!==last.hashSize)return [];
  const found=[];let from=0,folderEnd=-1,folderStart=-1,folderBlocked=false;
  for(let index=0;index<last.count;index++){
    if((index&LOOKUP_SLICE)===LOOKUP_SLICE)await nextTurn();
    // The pass holds only for names in git's order, each after the one before: a file that is not so is not taken at all.
    if(index&&last.buffer.compare(last.buffer,last.nameStart[index-1],last.nameEnd[index-1],last.nameStart[index],last.nameEnd[index])<=0)return [];
    const flags=flagsOf(last,index),mode=last.buffer.readUInt32BE(last.at[index]+24);
    if(flags&(STAGE|EXTENDED)||(mode!==0o100644&&mode!==0o100755&&mode!==0o120000))continue;
    const key=last.buffer,start=last.nameStart[index],end=last.nameEnd[index];
    if(!isUtf8(key.subarray(start,end)))continue;
    from=firstFrom(current,key,start,end,from);
    if(holds(current,from,key,start,end))continue;
    // A file in current inside it: the first name from "<name>/" on starts with it.
    const inside=Buffer.concat([key.subarray(start,end),Buffer.from("/")]),next=firstFrom(current,inside,0,inside.length,from);
    if(next<current.count&&current.nameEnd[next]-current.nameStart[next]>=inside.length&&current.buffer.compare(inside,0,inside.length,current.nameStart[next],current.nameStart[next]+inside.length)===0)continue;
    // A folder of it a file in current: each folder looked for once, for the first name in it.
    const slash=key.lastIndexOf(0x2f,end-1),folder=slash>=start?slash:start;
    if(folder!==folderEnd-folderStart+start||folderStart<0||key.compare(key,folderStart,folderEnd,start,folder)!==0){
      folderBlocked=false;
      for(let cut=key.indexOf(0x2f,start);cut>=0&&cut<=folder&&cut<end;cut=key.indexOf(0x2f,cut+1))if(holds(current,firstFrom(current,key,start,cut),key,start,cut)){folderBlocked=true;break}
      folderStart=start;folderEnd=folder;
    }
    if(folderBlocked)continue;
    found.push({entry:index,at:from});
  }
  return found;
}

// The cache tree (the TREE extension) of an index with entries added under these folders (each "<path>/", "" for the top), as git
// leaves it when it adds them: those folders' trees, and the top's, are no longer known (an entry count of -1 and no object id), and
// every other stays, so write-tree hashes again only those. null for one that cannot be read so, which is then left out.
function staleTree(data,hashSize,folders){
  const parts=[];let at=0;
  const node=path=>{
    const nul=data.indexOf(0,at),space=data.indexOf(0x20,nul+1),newline=data.indexOf(0x0a,space+1);
    if(nul<0||space<0||newline<0)throw new Error("unreadable cache tree");
    const entries=Number(data.toString("latin1",nul+1,space)),subtrees=Number(data.toString("latin1",space+1,newline));
    if(!Number.isInteger(entries)||!Number.isInteger(subtrees)||subtrees<0)throw new Error("unreadable cache tree");
    const known=entries>=0,end=newline+1+(known?hashSize:0);if(end>data.length)throw new Error("unreadable cache tree");
    if(known&&folders.has(path))parts.push(data.subarray(at,nul+1),Buffer.from(`-1 ${subtrees}\n`,"latin1"));else parts.push(data.subarray(at,end));
    at=end;
    for(let sub=0;sub<subtrees;sub++){const name=data.toString("latin1",at,data.indexOf(0,at));node(path+name+"/")}
  };
  try{node("");return at===data.length?Buffer.concat(parts):null}catch{return null}
}
// The index being made (current) with the carried entries of last (carryCandidates' answer, each before current's entry at) put in
// their places, as the buffers to write one after another: the entries copied as they are, the cache tree made stale where they went
// (staleTree), every other extension left out (git makes again what it needs of them: the untracked cache, the fsmonitor data and the
// offset tables would name the wrong entries), and a checksum of zeros.
export function mergedIndex(current,last,carried){
  const header=Buffer.alloc(12);header.write("DIRC",0,"latin1");header.writeUInt32BE(current.version,4);header.writeUInt32BE(current.count+carried.length,8);
  const parts=[header],folders=new Set([""]);let cursor=12;
  for(const {entry,at} of carried){
    const to=at<current.count?current.at[at]:current.entriesEnd;
    if(to>cursor)parts.push(current.buffer.subarray(cursor,to));cursor=to;
    parts.push(last.buffer.subarray(last.at[entry],entryEnd(last,entry)));
    const name=entryName(last,entry).toString("latin1");for(let cut=name.indexOf("/");cut>=0;cut=name.indexOf("/",cut+1))folders.add(name.slice(0,cut+1));
  }
  parts.push(current.buffer.subarray(cursor,current.entriesEnd));
  const tree=current.extensions.find(item=>item.name==="TREE"),stale=tree?staleTree(current.buffer.subarray(tree.at+8,tree.end),current.hashSize,folders):null;
  if(stale){const head=Buffer.alloc(8);head.write("TREE",0,"latin1");head.writeUInt32BE(stale.length,4);parts.push(head,stale)}
  parts.push(Buffer.alloc(current.hashSize));
  return parts;
}

// What a repository's last capture keeps for the next (its last-<hash>.index): an index of version 2 holding only the capture's
// untracked entries, copied with their stat data, and the extension TCLK, the time (milliseconds, a double) on the worktree's own clock
// before that capture's add -A read them. capture is the capture's index, tracked the one read-tree made from HEAD before it (empty for
// a repository with no commit): an entry of a file or link of stage 0 that tracked lacks is untracked, found in one pass over both in
// git's order, with no git process asked.
export async function untrackedIndex(capture,tracked,clock){
  const picked=[];let at=0;
  for(let index=0;index<capture.count;index++){
    if((index&LOOKUP_SLICE)===LOOKUP_SLICE)await nextTurn();
    const start=capture.nameStart[index],end=capture.nameEnd[index];
    while(at<tracked.count&&compareName(tracked,at,capture.buffer,start,end)<0)at++;
    if(holds(tracked,at,capture.buffer,start,end))continue;
    const mode=capture.buffer.readUInt32BE(capture.at[index]+24);
    if(flagsOf(capture,index)&(STAGE|EXTENDED)||(mode!==0o100644&&mode!==0o100755&&mode!==0o120000))continue;
    picked.push(capture.buffer.subarray(capture.at[index],entryEnd(capture,index)));
  }
  const header=Buffer.alloc(12);header.write("DIRC",0,"latin1");header.writeUInt32BE(2,4);header.writeUInt32BE(picked.length,8);
  const time=Buffer.alloc(16);time.write("TCLK",0,"latin1");time.writeUInt32BE(8,4);time.writeDoubleBE(clock,8);
  return Buffer.concat([header,...picked,time,Buffer.alloc(capture.hashSize)]);
}
// The time an untrackedIndex was made with, or null for a file without it.
export function indexClock(table){
  const item=table.extensions.find(extension=>extension.name==="TCLK");
  if(!item||item.end-item.at!==16)return null;
  const clock=table.buffer.readDoubleBE(item.at+8);
  return Number.isFinite(clock)?clock:null;
}
export const nameList=(table,entries)=>Buffer.concat(entries.flatMap(({entry})=>[entryName(table,entry),NUL]));
