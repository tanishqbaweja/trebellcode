import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carryCandidates, entryName, entryTable, indexClock, mergedIndex, sameEntries, untrackedIndex, wholeTree } from "../src/checkpoint-index.mjs";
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
// repository, for each of 32 repositories): the ones the index read-tree made from HEAD lacks, found in one pass over both with no git
// process (git diff-index named them), with the time on the worktree's clock its add -A read them after.
test("a last capture's file holds only the entries the index read from HEAD lacks and the time they were read after",async()=>{
  const repo=await mkdtemp(join(tmpdir(),"trebell-checkpoint-untracked-index-"));
  try{
    await git(repo,["init"]);
    const capture=join(repo,"capture.index"),head=join(repo,"head.index"),empty=join(repo,"empty.index");
    await indexOf(repo,capture,["kept.txt","new/one.txt","new/two.txt","tracked.txt","zeta.txt"]);
    // HEAD's entries: two of the capture's files, and one the capture lacks (deleted since).
    await indexOf(repo,head,["gone.txt","kept.txt","tracked.txt"]);
    await git(repo,["read-tree","--empty"],{env:{...process.env,GIT_INDEX_FILE:empty}});
    const table=await entryTable(await readFile(capture)),clock=Date.UTC(2026,0,5,10,0,5,250);
    const kept=await entryTable(await untrackedIndex(table,await entryTable(await readFile(head)),clock));
    assert.deepEqual(names(kept),["new/one.txt","new/two.txt","zeta.txt"]);assert.equal(indexClock(kept),clock);
    assert.deepEqual(names(await entryTable(await untrackedIndex(table,await entryTable(await readFile(empty)),clock))),names(table),"with no HEAD every entry is untracked");
  }finally{await rm(repo,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A capture takes HEAD's tree as what was staged, with no git process, only when the repository's index holds just what the index
// read-tree made from HEAD holds; other content, another mode, an intent-to-add entry or a conflict's stage is something staged, whose
// tree git writes. The tree is the one the cache tree names whole at its root.
test("the repository's index holds what HEAD holds only with the same names, modes and objects, of stage 0 and not intent-to-add",async()=>{
  const repo=await mkdtemp(join(tmpdir(),"trebell-checkpoint-same-entries-"));
  try{
    await git(repo,["init"]);
    const blob=async text=>(await git(repo,["hash-object","-w","--stdin"],{input:text})).stdout.trim(),empty=await blob(""),other=await blob("other\n");
    // An index of a.txt (empty) and b/c.txt, then each step given.
    const made=async(name,steps=[])=>{
      const file=join(repo,name),env={...process.env,GIT_INDEX_FILE:file};
      await git(repo,["update-index","--add","--cacheinfo",`100644,${empty},a.txt`],{env});await git(repo,["update-index","--add","--cacheinfo",`100644,${other},b/c.txt`],{env});
      for(const step of steps)await git(repo,step.args,{env,...(step.input==null?{}:{input:step.input})});
      return {file,env};
    };
    const table=async index=>entryTable(await readFile(index.file));
    const head=await made("head.index"),tree=(await git(repo,["write-tree"],{env:head.env})).stdout.trim(),tracked=await table(head);
    assert.equal(wholeTree(tracked),tree,"the cache tree's root names the tree write-tree made");
    const same=await made("same.index");
    assert.equal(wholeTree(await table(same)),null,"an index with no whole cache tree names none");
    assert.equal(await sameEntries(await table(same),tracked),true);
    assert.equal(await sameEntries(await table(await made("content.index",[{args:["update-index","--cacheinfo",`100644,${other},a.txt`]}])),tracked),false,"other content staged");
    assert.equal(await sameEntries(await table(await made("mode.index",[{args:["update-index","--cacheinfo",`100755,${empty},a.txt`]}])),tracked),false,"another mode staged");
    await writeFile(join(repo,"a.txt"),"");
    assert.equal(await sameEntries(await table(await made("intent.index",[{args:["update-index","--force-remove","a.txt"]},{args:["add","-N","a.txt"]}])),tracked),false,"an intent-to-add entry");
    assert.equal(await sameEntries(await table(await made("stage.index",[{args:["update-index","--index-info"],input:`0 ${"0".repeat(40)}\ta.txt\n100644 ${empty} 2\ta.txt\n`}])),tracked),false,"a conflict's stage");
  }finally{await rm(repo,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});
