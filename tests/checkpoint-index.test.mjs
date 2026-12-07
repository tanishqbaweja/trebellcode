import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carryCandidates, entryName, entryTable, indexClock, mergedIndex, untrackedIndex } from "../src/checkpoint-index.mjs";
import { git } from "../src/git-service.mjs";

// An index of these paths, made by git in the repository at repo (each path's blob its own name), at file.
async function indexOf(repo,file,paths){
  const env={...process.env,GIT_INDEX_FILE:file};
  for(const path of paths){
    const blob=(await git(repo,["hash-object","-w","--stdin"],{input:path+"\n"})).stdout.trim();
    await git(repo,["update-index","--add","--cacheinfo",`100644,${blob},${path}`],{env});
  }
  return env;
}
const names=table=>Array.from({length:table.count},(_,index)=>entryName(table,index).toString("utf8"));

// The last capture's untracked entries go into the index being made in one pass in git's order, each looked for there from where the
// one before it went, with no set of every name and folder (which took most of a second and hundreds of megabytes for an index of
// half a million entries). One the index has, one whose folder is a file there and one that is a folder of a file there stay out
// (one name cannot be both); the rest go in their places, and the cache tree is made stale above each, so write-tree makes their
// trees again rather than giving the tree the index had before.
test("the last capture's untracked entries go in their places in one ordered pass, past the names the index being made has",async()=>{
  const repo=await mkdtemp(join(tmpdir(),"trebell-checkpoint-index-"));
  try{
    await git(repo,["init"]);
    const current=join(repo,"current.index"),last=join(repo,"last.index"),merged=join(repo,"merged.index");
    const env=await indexOf(repo,current,["a","a.txt","b/c.txt","d","f/g/h.txt"]);
    const before=(await git(repo,["write-tree"],{env})).stdout.trim();
    await indexOf(repo,last,["a/x.txt","b","b.txt","c/d/e.txt","d","d.d","e","f/g/i.txt"]);
    const now=await entryTable(await readFile(current)),then=await entryTable(await readFile(last));
    assert.ok(now.extensions.some(item=>item.name==="TREE"),"write-tree gave the index a cache tree");
    const carried=await carryCandidates(now,then);
    assert.deepEqual(carried.map(({entry})=>entryName(then,entry).toString("utf8")),["b.txt","c/d/e.txt","d.d","e","f/g/i.txt"]);
    await writeFile(merged,Buffer.concat(mergedIndex(now,then,carried)));
    const mergedEnv={...process.env,GIT_INDEX_FILE:merged};
    assert.deepEqual((await git(repo,["ls-files"],{env:mergedEnv})).stdout.trim().split("\n"),["a","a.txt","b.txt","b/c.txt","c/d/e.txt","d","d.d","e","f/g/h.txt","f/g/i.txt"]);
    const tree=(await git(repo,["write-tree"],{env:mergedEnv})).stdout.trim();
    assert.notEqual(tree,before,"the trees above the carried entries are made again");
    assert.deepEqual((await git(repo,["ls-tree","-r","--name-only",tree])).stdout.trim().split("\n"),["a","a.txt","b.txt","b/c.txt","c/d/e.txt","d","d.d","e","f/g/h.txt","f/g/i.txt"]);
    assert.equal((await git(repo,["ls-tree","--name-only",tree,"f/g/"])).stdout.trim(),"f/g/h.txt\nf/g/i.txt");
  }finally{await rm(repo,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// What a repository's last capture keeps is its untracked entries only (it kept the whole index, tens of megabytes for a large
// repository, for each of 32 repositories), with the time on the worktree's clock its add -A read them after.
test("a last capture's file holds only the untracked entries it is given and the time they were read after",async()=>{
  const repo=await mkdtemp(join(tmpdir(),"trebell-checkpoint-untracked-index-"));
  try{
    await git(repo,["init"]);
    const capture=join(repo,"capture.index");await indexOf(repo,capture,["kept.txt","new/one.txt","new/two.txt","tracked.txt","zeta.txt"]);
    const table=await entryTable(await readFile(capture)),clock=Date.UTC(2026,0,5,10,0,5,250);
    const file=await untrackedIndex(table,Buffer.from("new/one.txt\0new/two.txt\0zeta.txt\0gone.txt\0"),clock);
    const kept=await entryTable(file);
    assert.deepEqual(names(kept),["new/one.txt","new/two.txt","zeta.txt"]);assert.equal(indexClock(kept),clock);
    assert.deepEqual(names(await entryTable(await untrackedIndex(table,null,clock))),names(table),"with no HEAD every entry is untracked");
  }finally{await rm(repo,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});
