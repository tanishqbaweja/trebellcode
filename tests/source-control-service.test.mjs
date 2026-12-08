import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CAPABILITIES,
  detectSourceControlProvider,
  parsePublishTarget,
  parseRemoteUrl,
  publishRepository,
  repositoryHasCommits,
  teaLoginFor,
  teaRepositoryFor,
  teaHttpStatus,
  createPullRequest,
  listPullRequests,
  pullRequestDetail,
  editPullRequest,
  editPullRequestComment,
  commentOnPullRequest,
  requestPullRequestReviewer,
  approvePullRequestWorkflows,
  revertPullRequest,
  mergePullRequest,
  rebasePullRequestStack,
  sourceControlGitAction,
  sourceControlPullRequestTemplate,
  sourceControlRecentCommitSubjects,
  sourceControlReviewRangeContext,
  sourceControlDiagnostics,
  withSourceControlExecutor,
  checkoutPullRequest,
} from "../src/source-control-service.mjs";
import { git } from "../src/git-service.mjs";
import { createNativeSourceControlExecutor } from "../src/native-source-control.mjs";
import { pullRequestForBranch } from "../src/pr-link-utils.mjs";
import { withGermanColoredGit } from "./fixtures/git-catalog.mjs";

test("source control provider detection covers supported forges",()=>{
  assert.equal(detectSourceControlProvider("https://github.com/acme/widget.git"),"github");
  assert.equal(detectSourceControlProvider("git@gitlab.com:acme/widget.git"),"gitlab");
  assert.equal(detectSourceControlProvider("https://bitbucket.org/acme/widget.git"),"bitbucket");
  assert.equal(detectSourceControlProvider("git@ssh.dev.azure.com:v3/acme/project/widget"),"azure-devops");
  assert.equal(detectSourceControlProvider("https://dev.azure.com/acme/project/_git/widget"),"azure-devops");
});

test("unknown self-hosted remotes remain explicit instead of being guessed",()=>{
  assert.equal(detectSourceControlProvider("git@code.example.test:acme/widget.git"),"unknown");
});

test("remote parser handles scp and URL remotes without losing nested paths",()=>{
  assert.deepEqual(parseRemoteUrl("git@gitlab.example.com:group/subgroup/widget.git"),{
    raw:"git@gitlab.example.com:group/subgroup/widget.git",
    host:"gitlab.example.com",
    path:"group/subgroup/widget",
    ssh:true,
  });
  const parsed=parseRemoteUrl("https://gitlab.example.com/group/subgroup/widget.git");
  assert.equal(parsed.host,"gitlab.example.com");
  assert.equal(parsed.path,"group/subgroup/widget");
  assert.equal(parsed.ssh,false);
});

test("provider capabilities reflect known host limitations",()=>{
  assert.equal(CAPABILITIES.github.updateBranch,true);
  assert.equal(CAPABILITIES.github.viewedFiles,"host");
  assert.equal(CAPABILITIES.github.edit,true);
  assert.equal(CAPABILITIES.github.approveWorkflows,true);
  assert.equal(CAPABILITIES.github.revert,true);
  assert.equal(CAPABILITIES.gitlab.viewedFiles,"environment");
  assert.equal(CAPABILITIES.bitbucket.publish,true);
  assert.equal(CAPABILITIES["azure-devops"].publish,true);
  assert.equal(CAPABILITIES.gitlab.requestChanges,false);
  assert.equal(CAPABILITIES.gitlab.reviewers,true);
  assert.equal(CAPABILITIES.forgejo.reviewers,true);
  assert.equal(CAPABILITIES.forgejo.publish,true);
  assert.equal(CAPABILITIES["azure-devops"].reviewers,true);
  assert.equal(CAPABILITIES.bitbucket.reviewers,true);
  assert.equal(CAPABILITIES.bitbucket.updateBranch,false);
  assert.equal(CAPABILITIES["azure-devops"].comment,true);
  assert.equal(CAPABILITIES["azure-devops"].editComments,true);
  // A merged pull request's title and description: GitHub, GitLab and Forgejo still edit them; Bitbucket and Azure DevOps refuse
  // to change one that is merged (completed).
  assert.deepEqual(Object.fromEntries(Object.entries(CAPABILITIES).map(([host,can])=>[host,can.editMerged])),{github:true,gitlab:true,forgejo:true,bitbucket:false,"azure-devops":false});
});

function sourceFixtureExecutor(remoteUrl,{extraRun=null,extraStdin=null,onTempJson=null}={}){
  const executor={
    run:async(command,args,options={})=>{
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\t"+remoteUrl+" (fetch)\norigin\t"+remoteUrl+" (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      return extraRun?extraRun(command,args,options):{ok:false,code:1,stdout:"",stderr:"unexpected command "+command+" "+args.join(" ")};
    },
    runStdin:async(command,args,input,options={})=>extraStdin?extraStdin(command,args,input,options):{ok:false,code:1,stdout:"",stderr:"unexpected stdin command"},
  };
  executor.withTempJsonFile=async(content,callback)=>{
    onTempJson?.(content);
    return callback("/tmp/trebell-azure-request.json");
  };
  return executor;
}

test("source-control diagnostics tolerate Git probe without an auth command",async()=>{
  const executor=sourceFixtureExecutor("https://github.com/acme/widget.git",{
    extraRun:async(command,args)=>{
      if(command==="git"&&args[0]==="--version")return {ok:true,code:0,stdout:"git version 2.51.0.windows.1\n",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"not installed"};
    },
  });
  executor.secretValues=async()=>({});
  const diagnostics=await withSourceControlExecutor(executor,()=>sourceControlDiagnostics("/srv/app"));
  assert.deepEqual(diagnostics.git,{installed:true,authenticated:true,version:"git version 2.51.0.windows.1",detail:""});
  assert.equal(diagnostics.selectedProvider,"github");
});

// A host's command line tool that is not there at all is told to install itself. One that is there but fails its version check (it
// hangs, crashes, misses a library or is built for another processor) is named as failing, in its own words, as Git is: sending the
// person to install a tool they have would send them the wrong way.
test("source control diagnostics tell a tool that is not there from one that is there but fails its version check",async()=>{
  const versions={
    gh:{ok:false,code:1,stdout:"",stderr:"spawn gh ENOENT"},
    glab:{ok:false,code:1,stdout:"",stderr:"Command failed: glab --version"},
    tea:{ok:false,code:127,stdout:"",stderr:"bash: tea: command not found"},
    fj:{ok:false,code:127,stdout:"",stderr:"sh: 1: fj: not found"},
    az:{ok:false,code:1,stdout:"",stderr:"'az' is not recognized as an internal or external command,\r\noperable program or batch file."},
    git:{ok:false,code:127,stdout:"",stderr:"git: error while loading shared libraries: libpcre2-8.so.0: cannot open shared object file: No such file or directory"},
  };
  const executor=sourceFixtureExecutor("https://github.com/acme/widget.git",{
    extraRun:async(command,args)=>(args[0]==="--version"||args[0]==="version")&&versions[command]?versions[command]:{ok:false,code:1,stdout:"",stderr:"unexpected command"},
  });
  executor.secretValues=async()=>({});
  const diagnostics=await withSourceControlExecutor(executor,()=>sourceControlDiagnostics("/srv/app"));
  assert.deepEqual(diagnostics.providers.github,{installed:false,authenticated:false,version:null,detail:"Install GitHub CLI (`gh`).",label:"GitHub"});
  assert.deepEqual(diagnostics.providers.gitlab,{installed:true,failed:true,authenticated:false,version:null,detail:"Command failed: glab --version",label:"GitLab"});
  assert.deepEqual([diagnostics.providers.forgejo.installed,diagnostics.providers["azure-devops"].installed],[false,false]);
  // A program whose library is missing ends as a shell's missing program does, with 127, but says what it misses: it is there.
  assert.deepEqual(diagnostics.git,{installed:true,failed:true,authenticated:false,version:null,detail:versions.git.stderr});
  // On a remote host git runs through env, which says when there is no git at all.
  versions.git={ok:false,code:127,stdout:"",stderr:"env: 'git': No such file or directory"};
  assert.deepEqual((await withSourceControlExecutor(executor,()=>sourceControlDiagnostics("/srv/app"))).git,{installed:false,authenticated:false,version:null,detail:"Install Git."});
});

test("GitLab reviewer requests preserve existing reviewers and add the resolved username",async()=>{
  const calls=[];
  const executor=sourceFixtureExecutor("https://gitlab.com/acme/widget.git",{
    extraRun:async(command,args)=>{
      calls.push({command,args:[...args]});
      if(command==="glab"&&args[0]==="api"&&String(args[1]).startsWith("users?username="))return {ok:true,code:0,stdout:JSON.stringify([{id:22,username:"alice"}]),stderr:""};
      if(command==="glab"&&args[0]==="api"&&String(args[1]).includes("/merge_requests/7"))return {ok:true,code:0,stdout:JSON.stringify({reviewers:[{id:11,username:"bob"}]}),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    },
    extraStdin:async(command,args,input)=>{
      calls.push({command,args:[...args],input});
      return {ok:true,code:0,stdout:JSON.stringify({reviewers:[{id:11},{id:22}]}),stderr:""};
    },
  });
  const result=await withSourceControlExecutor(executor,()=>requestPullRequestReviewer("/srv/app",7,"alice"));
  assert.equal(result.ok,true);assert.equal(result.provider,"gitlab");
  const update=calls.find(call=>call.input);assert.ok(update);
  assert.deepEqual(JSON.parse(update.input).reviewer_ids,[11,22]);
});

// GitLab's reviewers are the people asked to review a merge request, and its approvals endpoint says who approved it. Every reviewer
// used to read as having reviewed and every file as 0 lines added and 0 removed.
test("a GitLab merge request shows who approved it, the reviewers still asked and each file's lines added and removed",async()=>{
  const mergeRequest="projects/acme%2Fwidget/merge_requests/7";
  const answers={
    [mergeRequest]:{iid:7,title:"Feature",description:"",state:"opened",web_url:"https://gitlab.com/acme/widget/-/merge_requests/7",source_branch:"feature",target_branch:"main",author:{username:"carol"},reviewers:[{username:"alice",name:"Alice"},{username:"bob",name:"Bob"}]},
    [mergeRequest+"/notes?per_page=100"]:[],
    [mergeRequest+"/changes"]:{diff_refs:{head_sha:"head7"},changes:[
      {old_path:"src/app.js",new_path:"src/app.js",diff:"@@ -1,3 +1,4 @@\n keep\n-old line\n+new line\n+--- a line that starts with dashes\n context\n"},
      {old_path:"README.md",new_path:"README.md",new_file:true,diff:"@@ -0,0 +1,2 @@\n+# Widget\n+\n"},
      {old_path:"big.bin",new_path:"big.bin",diff:""},
    ]},
    [mergeRequest+"/approvals"]:{approved:true,approvals_required:1,approvals_left:0,approved_by:[{user:{username:"alice",name:"Alice"}}]},
  };
  const executor=sourceFixtureExecutor("https://gitlab.com/acme/widget.git",{
    extraRun:async(command,args)=>{
      if(command==="glab"&&args[0]==="mr"&&args[1]==="list")return {ok:true,code:0,stdout:JSON.stringify([answers[mergeRequest]]),stderr:""};
      if(command==="glab"&&args[0]==="api"&&Object.hasOwn(answers,args[1]))return {ok:true,code:0,stdout:JSON.stringify(answers[args[1]]),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"404 Not Found"};
    },
  });
  const {item}=await withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",7,{provider:"gitlab"}));
  assert.deepEqual(item.reviews,[{author:{login:"alice",name:"Alice"},state:"APPROVED",body:""}]);
  assert.deepEqual(item.reviewRequests,[{login:"bob",name:"Bob"}]);
  assert.equal(item.reviewDecision,"APPROVED");
  assert.deepEqual(item.files.map(file=>[file.path,file.additions,file.deletions]),[["src/app.js",2,1],["README.md",2,0],["big.bin",0,0]]);
  // Approvals still to come leave the review required, and a list of merge requests, which reads no approvals, shows its reviewers
  // as asked only.
  answers[mergeRequest+"/approvals"]={approved:false,approvals_required:2,approvals_left:1,approved_by:[{user:{username:"alice",name:"Alice"}}]};
  assert.equal((await withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",7,{provider:"gitlab"}))).item.reviewDecision,"REVIEW_REQUIRED");
  const [listed]=(await withSourceControlExecutor(executor,()=>listPullRequests("/srv/app",{provider:"gitlab"}))).items;
  assert.deepEqual([listed.reviews,listed.reviewRequests.map(person=>person.login),listed.reviewDecision],[[],["alice","bob"],null]);
});

test("Azure DevOps reviewer requests use the supported reviewer add command",async()=>{
  const calls=[];
  const executor=sourceFixtureExecutor("https://dev.azure.com/acme/project/_git/widget",{
    extraRun:async(command,args)=>{
      calls.push({command,args:[...args]});
      if(command==="az"&&args.slice(0,4).join(" ")==="repos pr reviewer add")return {ok:true,code:0,stdout:"[]",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    },
  });
  const result=await withSourceControlExecutor(executor,()=>requestPullRequestReviewer("/srv/app",9,"alice@example.com"));
  assert.equal(result.ok,true);assert.equal(result.provider,"azure-devops");
  const call=calls.find(item=>item.command==="az");assert.ok(call);
  assert.deepEqual(call.args.slice(0,4),["repos","pr","reviewer","add"]);
  assert.ok(call.args.includes("alice@example.com"));
});

test("Azure DevOps pull request detail loads editable user comments through thread APIs",async()=>{
  const calls=[];
  const raw={pullRequestId:9,title:"Azure PR",description:"Body",status:"active",sourceRefName:"refs/heads/feature",targetRefName:"refs/heads/main",repository:{id:"repo-guid",project:{id:"project-guid"},webUrl:"https://dev.azure.com/acme/project/_git/widget"},createdBy:{uniqueName:"author@example.com"}};
  const executor=sourceFixtureExecutor("https://dev.azure.com/acme/project/_git/widget",{
    extraRun:async(command,args)=>{
      calls.push({command,args:[...args]});
      if(command==="az"&&args.slice(0,3).join(" ")==="repos pr show")return {ok:true,code:0,stdout:JSON.stringify(raw),stderr:""};
      if(command==="az"&&args.includes("pullRequestThreads"))return {ok:true,code:0,stdout:JSON.stringify({value:[{id:12,comments:[
        {id:3,content:"Keep this comment",commentType:1,isDeleted:false,author:{uniqueName:"me@example.com",displayName:"Me"}},
        {id:4,content:"System note",commentType:3,isDeleted:false,author:{displayName:"Azure DevOps"}},
      ]}]}),stderr:""};
      if(command==="az"&&args.includes("profiles"))return {ok:true,code:0,stdout:JSON.stringify({id:"me-guid",emailAddress:"me@example.com",displayName:"Me"}),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected az command"};
    },
  });
  const result=await withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",9));
  assert.equal(result.ok,true);assert.equal(result.provider,"azure-devops");
  assert.equal(result.capabilities.comment,true);assert.equal(result.capabilities.editComments,true);
  assert.deepEqual(result.item.comments,[{id:"12:3",threadId:12,nativeId:3,body:"Keep this comment",author:{login:"me@example.com",name:"Me"},canEdit:true}]);
  const threadCall=calls.find(call=>call.args.includes("pullRequestThreads"));assert.ok(threadCall);
  assert.ok(threadCall.args.includes("project=project-guid"));
  assert.ok(threadCall.args.includes("repositoryId=repo-guid"));
  assert.ok(threadCall.args.includes("pullRequestId=9"));
});

test("Azure DevOps comments create threads and edit the exact thread comment",async()=>{
  const calls=[],payloads=[];
  const raw={pullRequestId:9,repository:{id:"repo-guid",project:{id:"project-guid"}}};
  const executor=sourceFixtureExecutor("https://dev.azure.com/acme/project/_git/widget",{
    onTempJson:content=>payloads.push(JSON.parse(content)),
    extraRun:async(command,args)=>{
      calls.push({command,args:[...args]});
      if(command==="az"&&args.slice(0,3).join(" ")==="repos pr show")return {ok:true,code:0,stdout:JSON.stringify(raw),stderr:""};
      if(command==="az"&&args.includes("pullRequestThreads")&&args.includes("POST"))return {ok:true,code:0,stdout:JSON.stringify({id:21}),stderr:""};
      if(command==="az"&&args.includes("pullRequestThreadComments")&&args.includes("PATCH"))return {ok:true,code:0,stdout:JSON.stringify({id:5,content:"Edited"}),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected az command"};
    },
  });
  const created=await withSourceControlExecutor(executor,()=>commentOnPullRequest("/srv/app",9,"New comment"));
  const edited=await withSourceControlExecutor(executor,()=>editPullRequestComment("/srv/app",9,"21:5","Edited"));
  assert.equal(created.ok,true);assert.equal(edited.ok,true);
  assert.deepEqual(payloads[0],{comments:[{parentCommentId:0,content:"New comment",commentType:1}],status:1});
  assert.deepEqual(payloads[1],{content:"Edited"});
  const editCall=calls.find(call=>call.args.includes("pullRequestThreadComments"));assert.ok(editCall);
  assert.ok(editCall.args.includes("threadId=21"));assert.ok(editCall.args.includes("commentId=5"));
});

// Re-pinned note: the request goes through tea api with tea's login for the server (it went with fj's saved token, which Trebell
// no longer reads); the endpoint, method and body are as before.
test("Forgejo reviewer requests use the documented requested_reviewers endpoint",async()=>{
  const requests=[];
  const executor=sourceFixtureExecutor("https://forge.example/acme/widget.git",{
    extraRun:async(command,args)=>{
      if(command==="tea"&&args.join(" ")==="login list --output json")return {ok:true,code:0,stdout:JSON.stringify([{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"true"}]),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    },
    extraStdin:async(command,args,input)=>{requests.push({command,args:[...args],input});return {ok:true,code:0,stdout:"{}",stderr:"HTTP/1.1 201 Created\n\n"}},
  });
  const result=await withSourceControlExecutor(executor,()=>requestPullRequestReviewer("/srv/app",4,"alice",{provider:"forgejo"}));
  assert.equal(result.ok,true);assert.equal(result.provider,"forgejo");
  assert.equal(requests.length,1);assert.equal(requests[0].command,"tea");
  assert.match(requests[0].args.at(-1),/^\/repos\/acme\/widget\/pulls\/4\/requested_reviewers$/);
  assert.equal(requests[0].args[requests[0].args.indexOf("--method")+1],"POST");
  assert.deepEqual(JSON.parse(requests[0].input),{reviewers:["alice"],team_reviewers:[]});
});

test("Bitbucket reviewer requests resolve a user UUID and preserve existing reviewers",async()=>{
  const requests=[];
  const executor=sourceFixtureExecutor("https://bitbucket.org/acme/widget.git");
  executor.env=async()=>({TREBELL_BITBUCKET_ACCESS_TOKEN:"fixture-token"});
  executor.request=async(url,options={})=>{
    const target=String(url);requests.push({url:target,options});
    if(target.endsWith("/users/alice"))return {ok:true,status:200,text:JSON.stringify({uuid:"{alice-uuid}",nickname:"alice"})};
    if(target.endsWith("/repositories/acme/widget/pullrequests/5")&&(!options.method||options.method==="GET"))return {ok:true,status:200,text:JSON.stringify({reviewers:[{uuid:"{bob-uuid}"}]})};
    if(target.endsWith("/repositories/acme/widget/pullrequests/5")&&options.method==="PUT")return {ok:true,status:200,text:JSON.stringify({reviewers:[{uuid:"{bob-uuid}"},{uuid:"{alice-uuid}"}]})};
    return {ok:false,status:404,text:"not found"};
  };
  const result=await withSourceControlExecutor(executor,()=>requestPullRequestReviewer("/srv/app",5,"alice"));
  assert.equal(result.ok,true);assert.equal(result.provider,"bitbucket");
  const update=requests.find(item=>item.options.method==="PUT");assert.ok(update);
  assert.deepEqual(JSON.parse(update.options.body),{reviewers:[{uuid:"{bob-uuid}"},{uuid:"{alice-uuid}"}]});
});

test("publish targets enforce provider-specific repository paths",()=>{
  assert.deepEqual(parsePublishTarget("github","acme/widget"),{provider:"github",name:"acme/widget",path:"acme/widget"});
  assert.deepEqual(parsePublishTarget("gitlab","group/subgroup/widget"),{provider:"gitlab",name:"widget",namespace:"group/subgroup",path:"group/subgroup/widget"});
  assert.deepEqual(parsePublishTarget("forgejo","acme/widget"),{provider:"forgejo",name:"widget",owner:"acme",path:"acme/widget"});
  assert.deepEqual(parsePublishTarget("forgejo","widget"),{provider:"forgejo",name:"widget",owner:null,path:"widget"});
  assert.deepEqual(parsePublishTarget("bitbucket","workspace/widget"),{provider:"bitbucket",workspace:"workspace",name:"widget",path:"workspace/widget"});
  assert.deepEqual(parsePublishTarget("azure-devops","Project One/widget"),{provider:"azure-devops",project:"Project One",name:"widget",path:"Project One/widget"});
  assert.throws(()=>parsePublishTarget("bitbucket","widget"),/workspace\/repository/i);
  assert.throws(()=>parsePublishTarget("azure-devops","widget"),/project\/repository/i);
  assert.throws(()=>parsePublishTarget("forgejo","too/many/parts"),/owner\/repository/i);
});

// Re-pinned note: the account is tea's default login (it was the one server fj had a saved token for, which Trebell no longer reads);
// the requests, the organization repository and the push are as before.
test("Forgejo publishing reuses the configured account and pushes to the created organization repository",async()=>{
  const requests=[];let origin="";
  const login={name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"trebell",default:"true"};
  const executor={
    run:async(command,args)=>{
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&String(args.at(-1)).startsWith("refs/heads/main"))return {ok:true,code:0,stdout:origin?"origin/main\n":"",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:origin?"## main...origin/main\n":"## main\n",stderr:""};
      if(command==="git"&&args[0]==="remote"&&args[1]==="-v")return {ok:true,code:0,stdout:origin?"origin\t"+origin+" (fetch)\norigin\t"+origin+" (push)\n":"",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--verify")return {ok:true,code:0,stdout:"abc\n",stderr:""};
      if(command==="git"&&args[0]==="remote"&&args[1]==="add"){origin=args[3];return {ok:true,code:0,stdout:"",stderr:""}}
      if(command==="git"&&args[0]==="push")return {ok:true,code:0,stdout:"pushed",stderr:""};
      if(command==="tea"&&args.join(" ")==="login list --output json")return {ok:true,code:0,stdout:JSON.stringify([login]),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command "+command+" "+args.join(" ")};
    },
    runStdin:async(command,args,input)=>{
      const route=args.at(-1),method=args[args.indexOf("--method")+1];requests.push({command,route,method,input});
      if(command==="tea"&&route==="/user")return {ok:true,code:0,stdout:JSON.stringify({login:"trebell"}),stderr:"HTTP/1.1 200 OK\n\n"};
      if(command==="tea"&&route==="/orgs/acme/repos")return {ok:true,code:0,stdout:JSON.stringify({name:"widget",clone_url:"https://forge.example/acme/widget.git",html_url:"https://forge.example/acme/widget"}),stderr:"HTTP/1.1 201 Created\n\n"};
      return {ok:true,code:0,stdout:"not found",stderr:"HTTP/1.1 404 Not Found\n\n"};
    },
  };
  const result=await withSourceControlExecutor(executor,()=>publishRepository("/srv/app",{provider:"forgejo",name:"acme/widget",visibility:"private"}));
  assert.equal(result.ok,true);assert.equal(result.provider,"forgejo");assert.equal(result.pushed,true);
  assert.equal(result.url,"https://forge.example/acme/widget");
  assert.equal(origin,"https://forge.example/acme/widget.git");
  const create=requests.find(item=>item.route==="/orgs/acme/repos");assert.ok(create);
  assert.equal(create.method,"POST");
  assert.deepEqual(JSON.parse(create.input),{name:"widget",private:true,auto_init:false});
});

test("repository commit detection distinguishes an unborn branch from the first commit",{timeout:20000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-publish-head-"));
  try{
    await git(root,["init"]);assert.equal(await repositoryHasCommits(root),false);
    await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);await writeFile(join(root,"README.md"),"hello\n");await git(root,["add","README.md"]);await git(root,["commit","-m","first"]);
    assert.equal(await repositoryHasCommits(root),true);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});


// Trebell never reads another program's stored sign-in: it used to read the token fj (forgejo-cli) saves and send it to the server
// itself. Now every Forgejo or Gitea request goes through tea, which signs it in with its own login. With fj signed in and no tea,
// an action says what to do, and nothing is read for fj's sign-in, no request is sent and no fj command runs but its version and
// sign-in checks for the diagnostics.
test("Forgejo actions never read fj's saved sign-in: without tea they say to add a tea login and send nothing",async()=>{
  const read=[],requests=[],fjCommands=[];
  const executor=sourceFixtureExecutor("https://forge.example/acme/widget.git",{
    extraRun:async(command,args)=>{
      if(command==="fj"){fjCommands.push(args.join(" "));return {ok:true,code:0,stdout:args[0]==="version"?"fj 0.7.0\n":"ada@forge.example\n",stderr:""}}
      if(command==="tea")return {ok:false,code:1,stdout:"",stderr:"spawn tea ENOENT"};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command "+command};
    },
  });
  executor.readFile=async path=>{read.push(path);return JSON.stringify({hosts:{"forge.example":{type:"Application",token:"fj-saved-token"}}})};
  executor.readFjKeys=async()=>{read.push("fj keys");return {hosts:{"forge.example":{type:"Application",token:"fj-saved-token"}},aliases:{}}};
  executor.request=async(url,options)=>{requests.push({url:String(url),options});return {ok:true,status:200,text:"{}"}};
  const actions=[
    ()=>requestPullRequestReviewer("/srv/app",4,"alice",{provider:"forgejo"}),
    ()=>editPullRequest("/srv/app",7,{provider:"forgejo",title:"New title"}),
    ()=>commentOnPullRequest("/srv/app",7,"Looks good",{provider:"forgejo"}),
    ()=>mergePullRequest("/srv/app",7,{provider:"forgejo"}),
    ()=>createPullRequest("/srv/app",{provider:"forgejo",title:"Add",body:"Body"}),
  ];
  const told=/through tea: install tea and add a login for this server \(tea login add\)\. Trebell does not use the sign-in fj \(forgejo-cli\) keeps\./;
  for(const action of actions)await assert.rejects(withSourceControlExecutor(executor,action),told);
  // Publishing starts from a repository with no remote yet.
  const unpublished={...executor,run:async(command,args,options)=>command==="git"&&args[0]==="remote"?{ok:true,code:0,stdout:"",stderr:""}:executor.run(command,args,options)};
  await assert.rejects(withSourceControlExecutor(unpublished,()=>publishRepository("/srv/app",{provider:"forgejo",name:"acme/widget",visibility:"private"})),told);
  executor.secretValues=async()=>({});
  const diagnostics=await withSourceControlExecutor(executor,()=>sourceControlDiagnostics("/srv/app","forgejo"));
  assert.equal(diagnostics.providers.forgejo.authenticated,false,"fj's sign-in is not Trebell's way in");
  assert.match(diagnostics.providers.forgejo.detail,/tea login add/);
  assert.deepEqual(read,[],"fj's saved sign-in is never read");assert.deepEqual(requests,[],"nothing is sent with it");
  assert.deepEqual([...new Set(fjCommands)].sort(),["auth list","version"],"fj runs only for its own version and sign-in checks");
});

test("tea's login for a remote is the one serving its host, else the default, else the first",()=>{
  const logins=[
    {name:"work",url:"https://git.work.example",ssh_host:"git.work.example",user:"ada",default:"false"},
    {name:"home",url:"https://forge.example:3000",ssh_host:"ssh.forge.example",user:"ada",default:"true"},
    {name:"lab",url:"https://lab.example/gitea",ssh_host:"lab.example",user:"ada",default:"false"},
  ];
  assert.equal(teaLoginFor(logins,{host:"forge.example:3000"})?.name,"home");
  assert.equal(teaLoginFor(logins,{host:"ssh.forge.example"})?.name,"home");
  assert.equal(teaLoginFor(logins,{host:"Git.Work.Example"})?.name,"work");
  assert.equal(teaLoginFor(logins,{host:"other.example"})?.name,"home");
  assert.equal(teaLoginFor(logins.map(login=>({...login,default:"false"})),{host:"other.example"})?.name,"work");
  assert.equal(teaLoginFor([],{host:"forge.example"}),null);
  assert.equal(teaLoginFor(null,{host:"forge.example"}),null);
});

test("tea is asked about owner/repository, without the server's own sub-path",()=>{
  assert.equal(teaRepositoryFor({url:"https://forge.example"},"acme/widget"),"acme/widget");
  assert.equal(teaRepositoryFor({url:"https://lab.example/gitea"},"gitea/acme/widget"),"acme/widget");
  assert.equal(teaRepositoryFor({url:"https://lab.example/gitea/"},"gitea/acme/widget"),"acme/widget");
  assert.equal(teaRepositoryFor({url:"https://forge.example"},"group/acme/widget"),"acme/widget");
  assert.equal(teaRepositoryFor({url:"https://lab.example/gitea"},"gitea"),"gitea");
  assert.equal(teaRepositoryFor({url:"https://forge.example"},""),"");
});

test("tea api's status is read from the lines --include writes to standard error",()=>{
  assert.equal(teaHttpStatus("HTTP/1.1 200 OK\nContent-Type: application/json\n\n"),200);
  assert.equal(teaHttpStatus("HTTP/2.0 404 Not Found\r\nContent-Length: 2\r\n\r\n"),404);
  assert.equal(teaHttpStatus("warning: config file is old\nHTTP/1.1 201 Created\n"),201);
  for(const stderr of ["","Error: login not found",undefined,"HTTP/1.1 OK"])assert.equal(teaHttpStatus(stderr),0);
});

// A repository whose every Forgejo call goes through tea with the given logins; tea api answers through answer().
function teaFixture(remoteUrl,logins,answer){
  const calls=[];
  const executor=sourceFixtureExecutor(remoteUrl,{
    extraRun:async(command,args)=>{
      if(command==="tea"&&args.join(" ")==="login list --output json")return {ok:true,code:0,stdout:JSON.stringify(logins),stderr:""};
      if(command==="git"&&args[0]==="symbolic-ref")return {ok:false,code:1,stdout:"",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"not installed"};
    },
    extraStdin:async(command,args,input)=>{calls.push({command,args,input});return answer(args,input)},
  });
  return {executor,calls};
}
const teaAnswer=(status,body)=>({ok:true,code:0,stdout:typeof body==="string"?body:JSON.stringify(body),stderr:"HTTP/1.1 "+status+"\nContent-Type: application/json\n\n"});

test("without fj, Forgejo calls go through tea api with the login for the remote",async()=>{
  const logins=[{name:"other",url:"https://other.example",ssh_host:"other.example",user:"ada",default:"true"},{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"false"}];
  const {executor,calls}=teaFixture("git@forge.example:acme/widget.git",logins,args=>{
    if(args.at(-1).startsWith("/repos/acme/widget/pulls?"))return teaAnswer("200 OK",[{number:3,title:"Fix",state:"open",head:{ref:"fix",sha:"abc"},base:{ref:"main"},user:{login:"ada"},html_url:"https://forge.example/acme/widget/pulls/3"}]);
    return teaAnswer("201 Created",{html_url:"https://forge.example/acme/widget/pulls/4"});
  });
  const listed=await withSourceControlExecutor(executor,()=>listPullRequests("/srv/app",{provider:"forgejo"}));
  assert.equal(listed.ok,true);
  assert.deepEqual(listed.items.map(item=>[item.number,item.title,item.headRefName,item.url]),[[3,"Fix","fix","https://forge.example/acme/widget/pulls/3"]]);
  assert.deepEqual(calls[0].args,["api","--method","GET","--login","forge","--repo","acme/widget","--include","/repos/acme/widget/pulls?state=open&sort=recentupdate&page=1&limit=50"]);
  assert.equal(calls[0].input,"");
  const created=await withSourceControlExecutor(executor,()=>createPullRequest("/srv/app",{provider:"forgejo",title:"Add",body:"Body"}));
  assert.equal(created.url,"https://forge.example/acme/widget/pulls/4");
  assert.deepEqual(calls[1].args,["api","--method","POST","--login","forge","--repo","acme/widget","--data","@-","--include","/repos/acme/widget/pulls"]);
  assert.deepEqual(JSON.parse(calls[1].input),{base:"main",head:"main",title:"Add",body:"Body"});
});

// A repository can allow only fast-forward merges, and asking for any other merge then fails: the merge asks for fast-forward-only and
// says so. Only there (the owner's rule): where the repository allows another way to merge, the method chosen is asked for when it
// is allowed, and refused in Trebell's words, naming what is, when it is not; nothing is switched without a word.
test("a Forgejo merge asks for fast-forward-only only where the repository allows no other way, names the method it used, and refuses one not allowed",async()=>{
  const none={allow_merge_commits:false,allow_rebase:false,allow_rebase_explicit:false,allow_squash_merge:false};
  let settings={...none,allow_fast_forward_only_merge:true,default_merge_style:"fast-forward-only"};
  const logins=[{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"true"}];
  const {executor,calls}=teaFixture("https://forge.example/acme/widget.git",logins,args=>{
    if(args.at(-1)==="/repos/acme/widget")return settings?teaAnswer("200 OK",settings):teaAnswer("404 Not Found",{message:"not found"});
    return teaAnswer("200 OK","");
  });
  const merges=()=>calls.filter(call=>call.args.at(-1)==="/repos/acme/widget/pulls/5/merge");
  const asked=async method=>{
    const merged=await withSourceControlExecutor(executor,()=>mergePullRequest("/srv/app",5,{provider:"forgejo",method}));
    const sent=JSON.parse(merges().at(-1).input).Do;
    assert.equal(merged.method,sent,"the merge names the method it merged with");
    return sent;
  };
  assert.equal(await asked("squash"),"fast-forward-only");
  settings={...settings,allow_squash_merge:true};
  assert.equal(await asked("squash"),"squash");
  const sent=merges().length;
  await assert.rejects(asked("merge"),{message:"This repository does not allow merge commits. It allows squash merges: choose Squash as the Default PR merge in Settings, then merge."});
  settings={...settings,allow_merge_commits:true};
  await assert.rejects(asked("rebase"),{message:"This repository does not allow rebase merges. It allows merge commits and squash merges: choose Merge commit or Squash as the Default PR merge in Settings, then merge."});
  // Rebase with a merge commit is another way to merge, which Trebell does not offer: fast-forward-only is not the only way then.
  settings={...none,allow_rebase_explicit:true,allow_fast_forward_only_merge:true};
  await assert.rejects(asked("squash"),{message:"This repository does not allow squash merges. It allows only rebase with a merge commit, which Trebell does not merge with: merge it on the pull request's page."});
  settings={...none,allow_fast_forward_only_merge:false};
  await assert.rejects(asked("merge"),{message:"This repository does not allow merge commits. It allows none of the ways Trebell merges: merge it on the pull request's page."});
  assert.equal(merges().length,sent,"a method the repository does not allow is never asked for");
  // A server that names none of these settings, or whose settings cannot be read, is asked for the method chosen.
  settings={};assert.equal(await asked("rebase"),"rebase");
  settings=null;assert.equal(await asked("squash"),"squash");
});

test("a dismissed Forgejo review reads as dismissed, not as the approval or the request for changes it was",async()=>{
  const logins=[{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"true"}];
  const {executor}=teaFixture("https://forge.example/acme/widget.git",logins,args=>{
    const route=args.at(-1);
    if(route==="/repos/acme/widget/pulls/5")return teaAnswer("200 OK",{number:5,title:"Fix",state:"open",head:{ref:"fix",sha:"abc"},base:{ref:"main"},user:{login:"ada"}});
    if(route==="/repos/acme/widget/pulls/5/reviews")return teaAnswer("200 OK",[
      {id:1,user:{login:"bo"},state:"APPROVED",body:"Fine then",dismissed:true},
      {id:2,user:{login:"cy"},state:"REQUEST_CHANGES",body:"Needs a test",dismissed:true},
      {id:3,user:{login:"di"},state:"APPROVED",body:"",dismissed:false,stale:true},
    ]);
    return teaAnswer("200 OK",[]);
  });
  const {item}=await withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",5,{provider:"forgejo"}));
  assert.deepEqual(item.reviews.map(review=>[review.author.login,review.state,review.body]),[["bo","DISMISSED","Fine then"],["cy","DISMISSED","Needs a test"],["di","APPROVED",""]]);
});

// Two tea logins can serve one host: one for a server at its root and one for a server mounted below it. A remote under the mount is
// that server's, whatever order tea lists the logins in. An SSH remote's path names no mount, so tea's order decides for it.
test("tea's login for a remote is the one mounted deepest along the remote's path, among those serving its host, and for an SSH remote the first in tea's order",()=>{
  const logins=[
    {name:"root",url:"https://code.example",ssh_host:"code.example",user:"ada",default:"true"},
    {name:"mounted",url:"https://code.example/forgejo/",ssh_host:"code.example",user:"ada",default:"false"},
  ];
  const mountedRemote=parseRemoteUrl("https://code.example/forgejo/acme/widget.git");
  assert.equal(teaLoginFor(logins,mountedRemote)?.name,"mounted");
  assert.equal(teaLoginFor([...logins].reverse(),mountedRemote)?.name,"mounted");
  assert.equal(teaRepositoryFor(teaLoginFor(logins,mountedRemote),mountedRemote.path),"acme/widget");
  assert.equal(teaLoginFor(logins,parseRemoteUrl("https://code.example/acme/widget.git"))?.name,"root");
  assert.equal(teaLoginFor(logins,parseRemoteUrl("https://code.example/forgejo-two/acme/widget.git"))?.name,"root");
  // An SSH remote's path does not name the mount: the first login serving its host is taken, in tea's order, whichever that is.
  assert.equal(teaLoginFor(logins,parseRemoteUrl("git@code.example:acme/widget.git"))?.name,"root");
  assert.equal(teaLoginFor([...logins].reverse(),parseRemoteUrl("git@code.example:acme/widget.git"))?.name,"mounted");
  assert.equal(teaLoginFor([...logins].reverse(),parseRemoteUrl("ssh://git@code.example/acme/widget.git"))?.name,"mounted");
  assert.equal(teaLoginFor([logins[1]],parseRemoteUrl("git@code.example:acme/widget.git"))?.name,"mounted");
});

test("a tea api answer of 400 or more, or with no status, is an error even though tea exits 0",async()=>{
  const logins=[{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"true"}];
  let answer=teaAnswer("404 Not Found",{message:"The target couldn't be found."});
  const {executor}=teaFixture("https://forge.example/acme/widget.git",logins,()=>answer);
  await assert.rejects(withSourceControlExecutor(executor,()=>mergePullRequest("/srv/app",9,{provider:"forgejo",method:"rebase"})),/HTTP 404: \{"message":"The target couldn't be found\."\}/);
  answer={ok:true,code:0,stdout:"{}",stderr:""};
  await assert.rejects(withSourceControlExecutor(executor,()=>mergePullRequest("/srv/app",9,{provider:"forgejo"})),/no HTTP status/);
  answer={ok:false,code:1,stdout:"",stderr:"Error: login forge not found"};
  await assert.rejects(withSourceControlExecutor(executor,()=>mergePullRequest("/srv/app",9,{provider:"forgejo"})),/login forge not found/);
});

test("Forgejo publishing goes to the default tea login's server, as the signed-in person",async()=>{
  let origin="";const calls=[];
  const logins=[{name:"work",url:"https://git.work.example",ssh_host:"git.work.example",user:"ada",default:"false"},{name:"home",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"true"}];
  const executor={
    run:async(command,args)=>{
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main\n",stderr:""};
      if(command==="git"&&args[0]==="remote"&&args[1]==="-v")return {ok:true,code:0,stdout:origin?"origin\t"+origin+" (fetch)\norigin\t"+origin+" (push)\n":"",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--verify")return {ok:false,code:128,stdout:"",stderr:"fatal: unborn"};
      if(command==="git"&&args[0]==="remote"&&args[1]==="add"){origin=args[3];return {ok:true,code:0,stdout:"",stderr:""}}
      if(command==="tea"&&args.join(" ")==="login list --output json")return {ok:true,code:0,stdout:JSON.stringify(logins),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"not installed"};
    },
    runStdin:async(command,args,input)=>{
      calls.push({args,input});
      if(args.at(-1)==="/user")return teaAnswer("200 OK",{login:"ada"});
      return teaAnswer("201 Created",{clone_url:"https://forge.example/ada/widget.git",html_url:"https://forge.example/ada/widget"});
    },
  };
  const result=await withSourceControlExecutor(executor,()=>publishRepository("/srv/app",{provider:"forgejo",name:"ada/widget",visibility:"public"}));
  assert.equal(result.ok,true);assert.equal(result.pushed,false);assert.equal(result.url,"https://forge.example/ada/widget");
  assert.equal(origin,"https://forge.example/ada/widget.git");
  assert.deepEqual(calls.map(call=>call.args),[
    ["api","--method","GET","--login","home","--include","/user"],
    ["api","--method","POST","--login","home","--data","@-","--include","/user/repos"],
  ]);
  assert.deepEqual(JSON.parse(calls[1].input),{name:"widget",private:false,auto_init:false});
});

// Re-pinned note: the several servers are tea's logins, none of them the default (they were servers fj had saved tokens for).
test("Forgejo publishing with tea logins for several servers and no default one asks for one",async()=>{
  const executor={
    run:async(command,args)=>{
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--verify")return {ok:true,code:0,stdout:"abc\n",stderr:""};
      if(command==="tea"&&args.join(" ")==="login list --output json")return {ok:true,code:0,stdout:JSON.stringify([{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"false"},{name:"codeberg",url:"https://codeberg.org",ssh_host:"codeberg.org",user:"ada",default:"false"}]),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"not installed"};
    },
  };
  await assert.rejects(withSourceControlExecutor(executor,()=>publishRepository("/srv/app",{provider:"forgejo",name:"widget"})),/tea login default/);
});

test("source control commands stay inside the supplied environment executor",async()=>{
  const calls=[];
  const executor={
    run:async(command,args,options={})=>{
      calls.push({command,args:[...args],cwd:options.cwd});
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(command==="gh"&&args[0]==="pr"&&args[1]==="list")return {ok:true,code:0,stdout:JSON.stringify([{number:7,title:"Remote PR",state:"OPEN",isDraft:false,url:"https://github.com/acme/widget/pull/7"}]),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    },
  };
  const result=await withSourceControlExecutor(executor,()=>listPullRequests("/srv/app"));
  assert.equal(result.ok,true);
  assert.equal(result.provider,"github");
  assert.equal(result.items[0].number,7);
  assert.equal(calls.every(call=>!call.cwd||String(call.cwd).startsWith("/srv/app")),true);
  assert.equal(calls.some(call=>call.command==="gh"&&call.args[0]==="pr"),true);
});

test("remote auto-pull fetches, verifies default branch and fast-forwards inside the environment executor",async()=>{
  const calls=[];
  const executor={
    run:async(command,args,options={})=>{
      calls.push({command,args:[...args],cwd:options.cwd});
      if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
      if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main [behind 2]\n",stderr:""};
      if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
      if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(args[0]==="fetch")return {ok:true,code:0,stdout:"",stderr:""};
      if(args[0]==="config")return {ok:true,code:0,stdout:"origin\n",stderr:""};
      if(args[0]==="symbolic-ref")return {ok:true,code:0,stdout:"refs/remotes/origin/main\n",stderr:""};
      if(args[0]==="rev-list")return {ok:true,code:0,stdout:"2\t0\n",stderr:""};
      if(args[0]==="merge")return {ok:true,code:0,stdout:"Updating abc..def\n",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
    },
  };
  const result=await withSourceControlExecutor(executor,()=>sourceControlGitAction("/srv/app",{action:"auto-pull"}));
  assert.equal(result.ok,true);assert.equal(result.changed,true);assert.equal(result.defaultBranch,"main");assert.equal(result.behind,2);
  assert.equal(calls.some(call=>call.args[0]==="fetch"&&call.args[1]==="origin"),true);
  assert.equal(calls.some(call=>call.args[0]==="rev-list"&&call.args.at(-1)==="origin/main...HEAD"),true);
  // The fast-forward is to the upstream just fetched, from the repository alone: no second fetch, as git pull's, which a stalled network
  // would hold.
  assert.equal(calls.some(call=>call.args.join(" ")==="merge --ff-only @{upstream}"),true);
  assert.equal(calls.some(call=>call.args[0]==="pull"),false);
  assert.equal(calls.every(call=>!call.cwd||String(call.cwd).startsWith("/srv/app")),true);
});

test("recent commit subjects are read through the selected environment executor",async()=>{
  const calls=[];
  const executor={run:async(command,args,options={})=>{
    calls.push({command,args:[...args],cwd:options.cwd});
    if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
    if(args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
    if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
    if(args[0]==="log")return {ok:true,code:0,stdout:"Use conventional subject\nFix checkout race\n",stderr:""};
    return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
  }};
  const subjects=await withSourceControlExecutor(executor,()=>sourceControlRecentCommitSubjects("/srv/app",{limit:5}));
  assert.deepEqual(subjects,["Use conventional subject","Fix checkout race"]);
  assert.equal(calls.some(call=>call.args[0]==="log"&&call.cwd==="/srv/app"),true);
});

// Git text's recent subjects and the branch's commits come without signature lines (log.showSignature=true prints gpg's check among
// them) or color codes (color.ui=always), and the branch's diff without textconv output (git-crypt's driver decrypts its files).
test("Git text reads commit subjects and a branch's commits and diff without signature lines, color codes or textconv output",async()=>{
  const calls=[];
  const executor={run:async(command,args,options={})=>{
    calls.push([...args]);
    if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="branch")return {ok:true,code:0,stdout:"feature\n",stderr:""};
    if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"feature\nmain\n",stderr:""};
    if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"\n",stderr:""};
    if(args[0]==="status")return {ok:true,code:0,stdout:"## feature\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"",stderr:""};
    if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/feature\n",stderr:""};
    if(args[0]==="symbolic-ref")return {ok:false,code:1,stdout:"",stderr:""};
    if(args[0]==="log"||args[0]==="diff")return {ok:true,code:0,stdout:"x\n",stderr:""};
    return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
  }};
  await withSourceControlExecutor(executor,()=>sourceControlRecentCommitSubjects("/srv/app",{limit:5}));
  await withSourceControlExecutor(executor,()=>sourceControlReviewRangeContext("/srv/app",{base:"main"}));
  const logs=calls.filter(args=>args[0]==="log"),diffs=calls.filter(args=>args[0]==="diff");
  assert.equal(logs.length,2);assert.equal(diffs.length,2);
  for(const args of logs){assert.ok(args.includes("--no-show-signature"),args.join(" "));assert.ok(args.includes("--no-color"),args.join(" "))}
  for(const args of diffs)assert.ok(args.includes("--no-textconv"),args.join(" "));
});

test("GitHub pull request templates are read from committed blobs through the selected environment executor",async()=>{
  const calls=[];
  const template="## What changed\n\n## Verification";
  const executor={run:async(command,args,options={})=>{
    calls.push({command,args:[...args],cwd:options.cwd});
    if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
    if(args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
    if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
    if(args[0]==="ls-tree")return {ok:true,code:0,stdout:"100644 blob 0123456789012345678901234567890123456789\t.github/pull_request_template.md\0",stderr:""};
    if(args[0]==="cat-file")return {ok:true,code:0,stdout:template+"\n",stderr:""};
    return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
  }};
  const result=await withSourceControlExecutor(executor,()=>sourceControlPullRequestTemplate("/srv/app"));
  assert.equal(result,template);
  assert.equal(calls.some(call=>call.args[0]==="ls-tree"&&call.args.includes("HEAD")),true);
  assert.equal(calls.some(call=>call.args[0]==="cat-file"&&call.cwd==="/srv/app"),true);
});

test("pull request template detection ignores non-GitHub repositories",async()=>{
  const calls=[];
  const executor={run:async(command,args,options={})=>{
    calls.push({command,args:[...args],cwd:options.cwd});
    if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
    if(args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://gitlab.com/acme/widget.git (fetch)\norigin\thttps://gitlab.com/acme/widget.git (push)\n",stderr:""};
    if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
    return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
  }};
  assert.equal(await withSourceControlExecutor(executor,()=>sourceControlPullRequestTemplate("/srv/app")),null);
  assert.equal(calls.some(call=>call.args[0]==="ls-tree"),false);
});

// A GitHub repository at /srv/app, reached through an environment executor, whose tree lists `records` (git ls-tree -z records)
// and whose objects hold `contents` (object id -> text; an id it does not hold cannot be read). reads() lists the ids read, in order.
function templateRepository(records,contents={},{listing=true}={}){
  const calls=[];
  const executor={run:async(command,args,options={})=>{
    calls.push({command,args:[...args],cwd:options.cwd});
    if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
    if(args[0]==="ls-tree")return listing?{ok:true,code:0,stdout:records.map(record=>record+"\0").join(""),stderr:""}:{ok:false,code:128,stdout:"",stderr:"fatal: Not a valid object name"};
    if(args[0]==="cat-file"){const id=args.at(-1);return Object.hasOwn(contents,id)?{ok:true,code:0,stdout:contents[id],stderr:""}:{ok:false,code:128,stdout:"",stderr:"fatal: Not a valid object name "+id}}
    return {ok:true,code:0,stdout:"",stderr:""};
  }};
  return {
    calls,
    template:options=>withSourceControlExecutor(executor,()=>sourceControlPullRequestTemplate("/srv/app",options)),
    reads:()=>calls.filter(call=>call.args[0]==="cat-file").map(call=>call.args.at(-1)),
  };
}
const blobId=number=>String(number).padStart(40,"0");
const fileRecord=(path,id,mode="100644")=>`${mode} blob ${id}\t${path}`;

test("a pull request template is the first of the six template files GitHub's documentation names that has text, before a name in other letters",async()=>{
  const repo=templateRepository([
    fileRecord(".github/pull_request_template.md",blobId(1)),
    fileRecord(".github/PULL_REQUEST_TEMPLATE.md",blobId(2)),
    fileRecord("Pull_Request_Template.md",blobId(3)),
    fileRecord("PULL_REQUEST_TEMPLATE.md",blobId(4)),
    fileRecord("docs/pull_request_template.md",blobId(5)),
  ],{[blobId(2)]:" \n\t\n",[blobId(3)]:"## Mixed case",[blobId(4)]:"\n## Root template\n\n- [ ] Tested\n\n",[blobId(5)]:"## Docs template"});
  assert.equal(await repo.template(),"## Root template\n\n- [ ] Tested");
  // The first cannot be read and the second holds only white space; a name in other letters comes after the names GitHub's
  // documentation spells, and the docs file after the one found is never read.
  assert.deepEqual(repo.reads(),[blobId(1),blobId(2),blobId(4)]);
  assert.equal(repo.calls.filter(call=>call.args[0]==="cat-file").every(call=>call.cwd==="/srv/app"&&call.args[1]==="blob"),true);
});

test("only regular files git lists with a full object id are pull request templates",async()=>{
  const sha256Id=number=>String(number).padStart(64,"a");
  const repo=templateRepository([
    `120000 blob ${blobId(1)}\t.github/pull_request_template.md`,
    `160000 commit ${blobId(2)}\t.github/PULL_REQUEST_TEMPLATE.md`,
    `040000 tree ${blobId(3)}\tpull_request_template.md`,
    "100644 blob not-an-object-id\tPULL_REQUEST_TEMPLATE.md",
    fileRecord("docs/pull_request_template.md","1".repeat(41)),
    fileRecord("docs/PULL_REQUEST_TEMPLATE.md",sha256Id(6),"100755"),
  ],{[blobId(1)]:"## Link",[blobId(2)]:"## Submodule",[blobId(3)]:"## Folder",["1".repeat(41)]:"## Odd id",[sha256Id(6)]:"## Executable template"});
  assert.equal(await repo.template(),"## Executable template");
  assert.deepEqual(repo.reads(),[sha256Id(6)]);
});

test("a pull request template folder gives its one Markdown file that has text",async()=>{
  const repo=templateRepository([
    fileRecord(".github/PULL_REQUEST_TEMPLATE/blank.md",blobId(1)),
    fileRecord(".github/PULL_REQUEST_TEMPLATE/Feature.MD",blobId(2)),
    fileRecord(".github/PULL_REQUEST_TEMPLATE/nested/deep.md",blobId(3)),
    fileRecord(".github/PULL_REQUEST_TEMPLATE/notes.txt",blobId(4)),
  ],{[blobId(1)]:"\n\n",[blobId(2)]:"## Feature\n",[blobId(3)]:"## Deeper",[blobId(4)]:"Plain notes"});
  assert.equal(await repo.template(),"## Feature");
  assert.deepEqual(repo.reads(),[blobId(1),blobId(2)],"a file in a folder below, or one that is not Markdown, is not read");
  const emptyFirst=templateRepository([
    fileRecord(".github/PULL_REQUEST_TEMPLATE/empty.md",blobId(1)),
    fileRecord("PULL_REQUEST_TEMPLATE/only.md",blobId(2)),
    fileRecord("docs/PULL_REQUEST_TEMPLATE/later.md",blobId(3)),
  ],{[blobId(1)]:"",[blobId(2)]:"## Root folder",[blobId(3)]:"## Docs folder"});
  assert.equal(await emptyFirst.template(),"## Root folder");
  assert.deepEqual(emptyFirst.reads(),[blobId(1),blobId(2)]);
});

test("a pull request template folder that holds several templates gives none, whatever later folders hold",async()=>{
  const repo=templateRepository([
    fileRecord(".github/PULL_REQUEST_TEMPLATE/bug.md",blobId(1)),
    fileRecord(".github/PULL_REQUEST_TEMPLATE/feature.md",blobId(2)),
    fileRecord(".github/PULL_REQUEST_TEMPLATE/release.md",blobId(3)),
    fileRecord("docs/PULL_REQUEST_TEMPLATE/only.md",blobId(4)),
  ],{[blobId(1)]:"## Bug",[blobId(2)]:"## Feature",[blobId(3)]:"## Release",[blobId(4)]:"## Only"});
  assert.equal(await repo.template(),null);
  assert.deepEqual(repo.reads(),[blobId(1),blobId(2)],"reading stops at the second template");
});

test("a single pull request template file comes before every template folder",async()=>{
  const repo=templateRepository([
    fileRecord(".github/PULL_REQUEST_TEMPLATE/change.md",blobId(1)),
    fileRecord("docs/pull_request_template.md",blobId(2)),
  ],{[blobId(1)]:"## Folder",[blobId(2)]:"## Docs file"});
  assert.equal(await repo.template(),"## Docs file");
  assert.deepEqual(repo.reads(),[blobId(2)]);
});

test("a pull request template longer than 8,000 characters keeps its first 8,000",async()=>{
  const exact="x".repeat(8000);
  const whole=templateRepository([fileRecord("pull_request_template.md",blobId(1))],{[blobId(1)]:"\n  "+exact+"\n\n"});
  assert.equal(await whole.template(),exact);
  const cut=templateRepository([fileRecord("pull_request_template.md",blobId(1))],{[blobId(1)]:"y".repeat(7999)+"z and more"});
  assert.equal(await cut.template(),"y".repeat(7999)+"z\n\n[truncated]");
});

test("pull request templates are listed from the tree asked for, and a tree git refuses gives none",async()=>{
  const repo=templateRepository([fileRecord(".github/pull_request_template.md",blobId(1))],{[blobId(1)]:"## Feature branch"});
  assert.equal(await repo.template({treeish:"feature"}),"## Feature branch");
  const listing=repo.calls.find(call=>call.args[0]==="ls-tree");
  assert.equal(listing.cwd,"/srv/app");
  assert.equal(listing.args.includes("-z")&&listing.args.includes("-r"),true);
  assert.equal(listing.args.indexOf("feature")>=0&&listing.args.indexOf("feature")<listing.args.indexOf("--"),true);
  assert.deepEqual(listing.args.slice(listing.args.indexOf("--")+1),[
    ".github/pull_request_template.md",".github/PULL_REQUEST_TEMPLATE.md","pull_request_template.md","PULL_REQUEST_TEMPLATE.md",
    "docs/pull_request_template.md","docs/PULL_REQUEST_TEMPLATE.md",".github/PULL_REQUEST_TEMPLATE","PULL_REQUEST_TEMPLATE","docs/PULL_REQUEST_TEMPLATE",
  ]);
  const unnamed=templateRepository([fileRecord(".github/pull_request_template.md",blobId(1))],{[blobId(1)]:"## Head"});
  assert.equal(await unnamed.template({treeish:""}),"## Head");
  assert.equal(unnamed.calls.find(call=>call.args[0]==="ls-tree").args.includes("HEAD"),true);
  const refused=templateRepository([],{},{listing:false});
  assert.equal(await refused.template({treeish:"missing"}),null);
  assert.equal(refused.reads().length,0,"nothing is read once git refuses the tree");
  const option=templateRepository([fileRecord("pull_request_template.md",blobId(1))],{[blobId(1)]:"## Never"});
  assert.equal(await option.template({treeish:"--output=listing.txt"}),null);
  assert.equal(option.calls.some(call=>call.args[0]==="ls-tree"),false,"a tree name that starts with - never reaches git");
});

test("a GitHub repository's pull request template is read from what it committed",async()=>{
  const githubRemote="https://github.com/acme/widget.git";
  const root=await mkdtemp(join(tmpdir(),"trebell-pr-template-"));
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await git(root,["remote","add","origin",githubRemote]);
    await mkdir(join(root,".github","PULL_REQUEST_TEMPLATE"),{recursive:true});
    await writeFile(join(root,".github","PULL_REQUEST_TEMPLATE","change.md"),"## Folder template\n");
    await git(root,["add","."]);await git(root,["commit","-m","Add a template folder"]);
    assert.equal(await sourceControlPullRequestTemplate(root),"## Folder template");
    await writeFile(join(root,"pull_request_template.md"),"## Root template\n");
    assert.equal(await sourceControlPullRequestTemplate(root),"## Folder template","a template not committed yet is not read");
    await git(root,["add","pull_request_template.md"]);await git(root,["commit","-m","Add a root template"]);
    assert.equal(await sourceControlPullRequestTemplate(root),"## Root template");
    assert.equal(await sourceControlPullRequestTemplate(root,{treeish:"HEAD~1"}),"## Folder template");
  }finally{
    await rm(root,{recursive:true,force:true,maxRetries:30,retryDelay:100});
  }
});

test("pull request templates are looked for only in a Git repository, on origin's host or else the first fetch remote's",async()=>{
  // remoteLines: what git remote -v prints, or null for a folder outside any Git repository.
  const lookUp=async remoteLines=>{
    const asked=[];
    const executor={run:async(command,args)=>{
      asked.push(args[0]);
      if(args[0]==="rev-parse")return remoteLines?{ok:true,code:0,stdout:"/srv/app\n",stderr:""}:{ok:false,code:128,stdout:"",stderr:"fatal: not a git repository"};
      if(args[0]==="remote")return {ok:true,code:0,stdout:remoteLines.join("\n")+"\n",stderr:""};
      if(args[0]==="ls-tree")return {ok:true,code:0,stdout:`100644 blob ${"c".repeat(40)}\tPULL_REQUEST_TEMPLATE.md\0`,stderr:""};
      if(args[0]==="cat-file")return {ok:true,code:0,stdout:"## From the tree\n",stderr:""};
      return {ok:true,code:0,stdout:"",stderr:""};
    }};
    const template=await withSourceControlExecutor(executor,()=>sourceControlPullRequestTemplate("/srv/app"));
    return {template,listed:asked.includes("ls-tree")};
  };
  assert.deepEqual(await lookUp(null),{template:null,listed:false});
  assert.deepEqual(await lookUp([
    "upstream\thttps://gitlab.com/acme/widget.git (fetch)","upstream\thttps://gitlab.com/acme/widget.git (push)",
    "origin\tgit@github.com:acme/widget.git (fetch)","origin\tgit@github.com:acme/widget.git (push)",
  ]),{template:"## From the tree",listed:true},"origin counts first, wherever git lists it");
  assert.deepEqual(await lookUp([
    "origin\thttps://gitlab.com/acme/widget.git (push)",
    "fork\thttps://github.com/me/widget.git (fetch)","upstream\thttps://gitlab.com/acme/widget.git (fetch)",
  ]),{template:"## From the tree",listed:true},"with no origin to fetch from, the first fetch remote counts");
  assert.deepEqual(await lookUp([
    "origin\thttps://gitlab.com/acme/widget.git (fetch)","fork\thttps://github.com/me/widget.git (fetch)",
  ]),{template:null,listed:false},"a GitHub remote other than the one that counts gives none");
});

test("git's pull request template listing is read up to 128 KiB and each template up to 64 KiB",async()=>{
  const limits=[];
  const executor={run:async(command,args,options={})=>{
    if(args[0]==="rev-parse")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\n",stderr:""};
    if(args[0]==="ls-tree"||args[0]==="cat-file")limits.push([args[0],options.maxBuffer]);
    if(args[0]==="ls-tree")return {ok:true,code:0,stdout:`100644 blob ${"d".repeat(40)}\tdocs/pull_request_template.md\0`,stderr:""};
    if(args[0]==="cat-file")return {ok:true,code:0,stdout:"## Docs\n",stderr:""};
    return {ok:true,code:0,stdout:"",stderr:""};
  }};
  assert.equal(await withSourceControlExecutor(executor,()=>sourceControlPullRequestTemplate("/srv/app")),"## Docs");
  assert.deepEqual(limits,[["ls-tree",128*1024],["cat-file",64*1024]]);
  // With git on this machine, a template larger than its read gives no text, and the next place is tried.
  const root=await mkdtemp(join(tmpdir(),"trebell-pr-template-size-"));
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await git(root,["remote","add","origin","git@github.com:acme/widget.git"]);
    await mkdir(join(root,".github"),{recursive:true});await mkdir(join(root,"docs"),{recursive:true});
    await writeFile(join(root,".github","pull_request_template.md"),"## Too long\n"+"x".repeat(70*1024));
    await writeFile(join(root,"docs","pull_request_template.md"),"## Docs template\n");
    await git(root,["add","."]);await git(root,["commit","-m","Add two templates"]);
    assert.equal(await sourceControlPullRequestTemplate(root),"## Docs template");
  }finally{
    await rm(root,{recursive:true,force:true,maxRetries:30,retryDelay:100});
  }
});

// GitHub takes a template's name in any letters, and as a .txt file. When none of the names its documentation spells has text, the
// root, .github and docs are listed one level down, and each home's files named otherwise come first (Markdown before text), then
// each home's folders named otherwise.
test("a pull request template named in other letters or as .txt is a template, after the names GitHub's documentation spells",async()=>{
  const repo=templateRepository([
    fileRecord(".github/pull_request_template.md",blobId(1)),
    fileRecord(".github/Pull_Request_Template.TXT",blobId(2)),
    fileRecord(".github/Pull_Request_Template.md",blobId(3)),
    fileRecord("docs/Pull_Request_Template.md",blobId(4)),
  ],{[blobId(1)]:" \n",[blobId(2)]:"Plain text template",[blobId(3)]:"## Mixed case\n",[blobId(4)]:"## Docs"});
  assert.equal(await repo.template(),"## Mixed case");
  assert.deepEqual(repo.reads(),[blobId(1),blobId(3)]);
  const listings=repo.calls.filter(call=>call.args[0]==="ls-tree");
  assert.equal(listings.length,2);
  assert.deepEqual(listings[1].args,["ls-tree","--full-tree","-z","HEAD","--",".",".github/","docs/"]);
  const asText=templateRepository([fileRecord("pull_request_template.txt",blobId(5)),fileRecord("docs/PULL_REQUEST_TEMPLATE.TXT",blobId(6))],{[blobId(5)]:"Root text template\n",[blobId(6)]:"Docs text template"});
  assert.equal(await asText.template(),"Root text template");
  // A folder named in other letters is listed for its Markdown files, after every home's single files.
  const folder=templateRepository([
    `040000 tree ${blobId(7)}\t.github/pull_request_template`,fileRecord(".github/pull_request_template/feature.md",blobId(8)),
    fileRecord("docs/pull_request_template.txt",blobId(9)),
  ],{[blobId(8)]:"## Lowercase folder",[blobId(9)]:" "});
  assert.equal(await folder.template(),"## Lowercase folder");
  assert.deepEqual(folder.reads(),[blobId(9),blobId(8)]);
  assert.deepEqual(folder.calls.filter(call=>call.args[0]==="ls-tree").at(-1).args,["ls-tree","--full-tree","-z","-r","HEAD","--",".github/pull_request_template"]);
  // A folder of several templates still ends the search with none, and nothing spelled otherwise is listed then.
  const several=templateRepository([fileRecord(".github/PULL_REQUEST_TEMPLATE/bug.md",blobId(10)),fileRecord(".github/PULL_REQUEST_TEMPLATE/feature.md",blobId(11)),fileRecord("Pull_Request_Template.md",blobId(12))],
    {[blobId(10)]:"## Bug",[blobId(11)]:"## Feature",[blobId(12)]:"## Never"});
  assert.equal(await several.template(),null);
  assert.equal(several.calls.filter(call=>call.args[0]==="ls-tree").length,1);
});

test("a GitHub repository's template named in other letters, as .txt or in a lowercase folder is read from what it committed",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-pr-template-spelling-"));
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await git(root,["remote","add","origin","https://github.com/acme/widget.git"]);
    await writeFile(join(root,"README.md"),"widget\n");await git(root,["add","README.md"]);await git(root,["commit","-m","Start"]);
    assert.equal(await sourceControlPullRequestTemplate(root),null);
    await mkdir(join(root,"docs"),{recursive:true});await writeFile(join(root,"docs","Pull_Request_Template.txt"),"Docs text template\n");
    await git(root,["add","docs"]);await git(root,["commit","-m","Add a text template"]);
    assert.equal(await sourceControlPullRequestTemplate(root),"Docs text template");
    await mkdir(join(root,".github","pull_request_template"),{recursive:true});await writeFile(join(root,".github","Pull_Request_Template.MD"),"## Mixed case\n");
    await git(root,["add",".github"]);await git(root,["commit","-m","Add a mixed-case template"]);
    assert.equal(await sourceControlPullRequestTemplate(root),"## Mixed case");
    await git(root,["rm","-q","--cached","-r","docs",".github"]);
    await writeFile(join(root,".github","pull_request_template","change.md"),"## Lowercase folder\n");
    await git(root,["add",".github/pull_request_template/change.md"]);await git(root,["commit","-m","Keep only a lowercase template folder"]);
    assert.equal(await sourceControlPullRequestTemplate(root),"## Lowercase folder");
  }finally{
    await rm(root,{recursive:true,force:true,maxRetries:30,retryDelay:100});
  }
});

test("pull request writing context uses commit range and merge-base diff range against remote base",async()=>{
  const calls=[];
  const executor={run:async(command,args,options={})=>{
    calls.push({command,args:[...args],cwd:options.cwd});
    if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="branch")return {ok:true,code:0,stdout:"feature\nmain\n",stderr:""};
    if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"feature\nmain\n",stderr:""};
    if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/feature\norigin/main\n",stderr:""};
    if(args[0]==="status")return {ok:true,code:0,stdout:"## feature...origin/feature\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
    if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/feature\n",stderr:""};
    if(args[0]==="symbolic-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
    if(args[0]==="rev-parse"&&args[1]==="--verify")return {ok:true,code:0,stdout:"deadbeef\n",stderr:""};
    if(args[0]==="log"&&args.includes("origin/main..HEAD"))return {ok:true,code:0,stdout:"abc Tidy the importer\n",stderr:""};
    if(args[0]==="diff"&&args.includes("--stat"))return {ok:true,code:0,stdout:" importer.mjs | 1 +\n",stderr:""};
    if(args[0]==="diff"&&args.includes("--patch"))return {ok:true,code:0,stdout:"diff --git a/importer.mjs b/importer.mjs\n",stderr:""};
    return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
  }};
  const result=await withSourceControlExecutor(executor,()=>sourceControlReviewRangeContext("/srv/app"));
  assert.equal(result.baseBranch,"main");
  assert.equal(result.baseRef,"origin/main");
  assert.match(result.commitSummary,/Tidy the importer/);
  assert.equal(calls.some(call=>call.args[0]==="log"&&call.args.includes("origin/main..HEAD")),true);
  const diffCalls=calls.filter(call=>call.args[0]==="diff");
  assert.equal(diffCalls.length,2);
  assert.equal(diffCalls.every(call=>call.args.includes("origin/main...HEAD")),true);
});

// A branch whose base moved on after it started. Ana pushes main to a shared remote ("hub") and starts "birds" from it with two
// commits; then Ben, in his own clone, pushes a commit to main that edits a file the branch never touched and adds another; Ana
// fetches. Only her origin/main has Ben's commit: her own main stays where she left it. Each test gets its own folder.
const ANA={name:"Ana Lopez",email:"ana@example.test"},BEN={name:"Ben Okafor",email:"ben@example.test"};
async function commitAs(person,checkout,files,subject){
  for(const [name,text] of Object.entries(files))await writeFile(join(checkout,name),text);
  await git(checkout,["add","--",...Object.keys(files)]);
  await git(checkout,["-c","user.name="+person.name,"-c","user.email="+person.email,"commit","--quiet","-m",subject]);
}
async function branchAfterBaseMovedOn(t){
  const folder=await mkdtemp(join(tmpdir(),"trebell-moved-base-"));
  t.after(()=>rm(folder,{recursive:true,force:true,maxRetries:20,retryDelay:250}));
  const hub=join(folder,"hub.git"),laptop=join(folder,"laptop"),teammate=join(folder,"teammate");
  await git(folder,["init","--quiet","--bare",hub]);
  await git(folder,["init","--quiet",laptop]);
  await git(laptop,["symbolic-ref","HEAD","refs/heads/main"]);
  await commitAs(ANA,laptop,{"guide.md":"# Field guide\n"},"Start the field guide");
  await git(laptop,["remote","add","origin",hub]);
  await git(laptop,["push","--quiet","--set-upstream","origin","main"]);
  await git(laptop,["switch","--quiet","--create","birds"]);
  await commitAs(ANA,laptop,{"birds.md":"Robin\nWren\n"},"Describe garden birds");
  await commitAs(ANA,laptop,{"birds.md":"Robin\nWren: a loud trill\n"},"Add the wren song");
  await git(folder,["clone","--quiet","--branch","main",hub,teammate]);
  await commitAs(BEN,teammate,{"guide.md":"# Field guide\nSee also the trees chapter.\n","trees.md":"Oak\nBirch\n"},"Add a chapter on trees");
  await git(teammate,["push","--quiet","origin","main"]);
  await git(laptop,["fetch","--quiet","origin"]);
  return laptop;
}
// The parts of the context as lists: commit subjects (git log --oneline), the paths of the --stat lines, the paths of the patch's file headers.
const subjectsOf=oneline=>oneline.split(/\r?\n/).filter(Boolean).map(line=>line.replace(/^[0-9a-f]+ /,""));
const statPaths=stat=>stat.split(/\r?\n/).filter(line=>line.includes("|")).map(line=>line.split("|")[0].trim());
const patchPaths=patch=>[...patch.matchAll(/^diff --git a\/(\S+) b\//gm)].map(match=>match[1]);

test("a pull request's commits and diff hold only the branch's own work after the base branch moves on",async t=>{
  const laptop=await branchAfterBaseMovedOn(t);
  // So the test cannot pass for the wrong reason: Ben's commit is on origin/main, not in the branch, and not on Ana's own main.
  const commitOf=async ref=>(await git(laptop,["rev-parse",ref])).stdout.trim();
  assert.deepEqual(subjectsOf((await git(laptop,["log","--oneline","-1","origin/main"])).stdout),["Add a chapter on trees"]);
  assert.equal((await git(laptop,["merge-base","--is-ancestor","origin/main","HEAD"],{allowFailure:true})).code,1);
  assert.notEqual(await commitOf("main"),await commitOf("origin/main"));
  const context=await sourceControlReviewRangeContext(laptop,{base:"main"});
  assert.equal(context.baseBranch,"main");
  assert.equal(context.baseRef,"origin/main");
  // Newest first, and neither Ben's later commit nor the commit the branch started from.
  assert.deepEqual(subjectsOf(context.commitSummary),["Add the wren song","Describe garden birds"]);
  // Neither the guide Ben edited nor the chapter he added, in either direction.
  assert.deepEqual(statPaths(context.diffSummary),["birds.md"]);
  assert.deepEqual(patchPaths(context.diff),["birds.md"]);
  assert.equal(context.cut,false);
});

test("a branch that merged the moved base back in still gets only its own commits and changes as pull request context",async t=>{
  const laptop=await branchAfterBaseMovedOn(t);
  await git(laptop,["-c","user.name="+ANA.name,"-c","user.email="+ANA.email,"merge","--quiet","--no-ff","--no-edit","-m","Merge the latest main into birds","origin/main"]);
  const context=await sourceControlReviewRangeContext(laptop,{base:"main"});
  assert.equal(context.baseRef,"origin/main");
  assert.deepEqual(subjectsOf(context.commitSummary),["Merge the latest main into birds","Add the wren song","Describe garden birds"]);
  assert.deepEqual(statPaths(context.diffSummary),["birds.md"]);
  assert.deepEqual(patchPaths(context.diff),["birds.md"]);
});

test("a branch whose diff outgrows the patch's 4 MB read still gets its pull request context, cut at the read",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-pr-large-"));
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await git(root,["checkout","-b","main"]);await writeFile(join(root,"base.txt"),"base\n");await git(root,["add","."]);await git(root,["commit","-m","Base commit"]);
    await git(root,["checkout","-b","feature"]);
    await writeFile(join(root,"generated.txt"),"generated line of a vendored or built file\n".repeat(120_000));
    await git(root,["add","."]);await git(root,["commit","-m","Add the generated file"]);
    const context=await sourceControlReviewRangeContext(root,{base:"main"});
    assert.match(context.commitSummary,/Add the generated file/);
    assert.match(context.diffSummary,/generated\.txt/);
    assert.match(context.diff,/^diff --git a\/generated\.txt/);
    assert.ok(context.diff.length>1024*1024&&context.diff.length<=4*1024*1024,String(context.diff.length));
    assert.equal(context.cut,true);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// git writes a checkout's files one by one, and one stopped half way left files of both commits: through an environment's executor
// too, a switch, a branch made at a start point, a pull, an automatic pull's pull, a worktree add and a pull request's checkout run
// until git ends (timeout 0), and the rest keep their deadlines.
test("source control's switch, branch at a start point, pull, automatic pull, worktree add and pull request checkout run until git ends",async()=>{
  const seen=[];
  const executor={run:async(command,args,options={})=>{
    seen.push([command+" "+args.slice(0,2).join(" "),options.timeout]);
    const answer=stdout=>({ok:true,code:0,stdout,stderr:""});
    if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return answer("/srv/app\n");
    // the new worktree's branch is not there yet: git's answer to rev-parse --verify -q refs/heads/<name> (exit code 1, nothing written)
    if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--verify"&&String(args.at(-1)).startsWith("refs/heads/"))return {ok:false,code:1,stdout:"",stderr:""};
    if(command==="git"&&args[0]==="branch")return answer("main\n");
    if(command==="git"&&args[0]==="for-each-ref")return answer(args.includes("refs/heads")?"main\n":"origin/main\n");
    if(command==="git"&&args[0]==="status")return answer("## main...origin/main\n");
    if(command==="git"&&args[0]==="remote")return answer("origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n");
    if(command==="git"&&args[0]==="worktree"&&args[1]==="list")return answer("worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n");
    if(command==="git"&&args[0]==="config")return args.at(-1)==="branch.main.remote"?answer("origin\n"):{ok:false,code:1,stdout:"",stderr:""};
    if(command==="git"&&args[0]==="symbolic-ref")return answer("refs/remotes/origin/main\n");
    if(command==="git"&&args[0]==="rev-list")return answer("2\t0\n");
    return answer("");
  }};
  const act=options=>withSourceControlExecutor(executor,()=>sourceControlGitAction("/srv/app",options));
  await act({action:"branch-create",name:"feature",startPoint:"origin/main"});await act({action:"branch-switch",name:"main"});await act({action:"pull"});
  assert.equal((await act({action:"auto-pull"})).changed,true);
  await act({action:"worktree-create",name:"tree",path:"/srv/app-tree"});
  await withSourceControlExecutor(executor,()=>checkoutPullRequest("/srv/app",7,{provider:"github"}));
  const watched=new Set(["git checkout -b","git switch main","git pull --ff-only","git merge --ff-only","git fetch origin","git worktree add","gh pr checkout"]);
  assert.deepEqual(seen.filter(([command])=>watched.has(command)),[
    ["git checkout -b",0],["git switch main",0],["git pull --ff-only",0],["git fetch origin",120000],["git merge --ff-only",0],["git worktree add",0],["gh pr checkout",0],
  ]);
});

// A bare origin and a bare fork beside a repository whose main is pushed to origin, in a folder of the test's own, with a source
// control action on the repository through the local executor. Here git and the repositories are real.
async function forkedRepository(name){
  const root=await mkdtemp(join(tmpdir(),`trebell-source-control-${name}-`)),origin=join(root,"origin.git"),fork=join(root,"fork.git"),work=join(root,"work");
  const named=async dir=>{await git(dir,["config","user.email","trebell@example.test"]);await git(dir,["config","user.name","Trebell Test"])};
  const commit=async(dir,file,text)=>{await writeFile(join(dir,file),text);await git(dir,["add",file]);await git(dir,["commit","-m",text.trim()])};
  for(const bare of [origin,fork])await git(root,["init","--bare","--initial-branch=main",bare]);
  await mkdir(work);await git(work,["init","-b","main"]);await named(work);await commit(work,"value.txt","one\n");
  await git(work,["remote","add","origin",origin]);await git(work,["remote","add","fork",fork]);await git(work,["push","-u","origin","main"]);
  const act=options=>withSourceControlExecutor(createNativeSourceControlExecutor(),()=>sourceControlGitAction(work,options));
  const has=async(remote,branch)=>(await git(remote,["rev-parse","--verify","--quiet","refs/heads/"+branch],{allowFailure:true})).ok;
  return {root,origin,fork,work,named,commit,act,has};
}

// As the Git panel's automatic pull does (git-service safeAutoPull): it fetches from the branch's own remote, while a local branch
// named origin/main makes git spell the upstream remotes/origin/main, whose first part named a remote called remotes.
test("source control's automatic pull fetches from the branch's own remote, also while a local branch is named like its upstream",{timeout:300_000},async()=>{
  const f=await forkedRepository("auto-pull"),peer=join(f.root,"peer");
  try{
    await git(f.work,["branch","origin/main"]);
    await git(f.root,["clone",f.origin,peer]);await f.named(peer);await f.commit(peer,"value.txt","two\n");await git(peer,["push","origin","HEAD:main"]);
    const pulled=await f.act({action:"auto-pull"});
    assert.deepEqual([pulled.ok,pulled.changed,pulled.info.upstream],[true,true,"remotes/origin/main"]);
    assert.equal(readFileSync(join(f.work,"value.txt"),"utf8"),"two\n");
  }finally{await rm(f.root,{recursive:true,force:true,maxRetries:30,retryDelay:100})}
});

// As the Git panel's Push does (git-service pushArguments): a branch's first push goes where git is set to push it, and a branch that
// tracks another local branch is published there and keeps tracking it.
test("source control's Push goes where git is set to push, as the Git panel's does",{timeout:300_000},async()=>{
  const f=await forkedRepository("push");
  try{
    await git(f.work,["config","remote.pushDefault","fork"]);
    await git(f.work,["switch","-c","feature"]);await f.commit(f.work,"feature.txt","feature\n");
    assert.equal((await f.act({action:"push",setUpstream:true})).info.upstream,"fork/feature");
    assert.deepEqual([await f.has(f.fork,"feature"),await f.has(f.origin,"feature")],[true,false]);
    await git(f.work,["switch","-c","topic","--track","main"]);await f.commit(f.work,"topic.txt","topic\n");
    assert.equal((await f.act({action:"push",setUpstream:false})).info.upstream,"main");
    assert.deepEqual([await f.has(f.fork,"topic"),await f.has(f.origin,"topic")],[true,false]);
  }finally{await rm(f.root,{recursive:true,force:true,maxRetries:30,retryDelay:100})}
});

test("source-control branch switching rejects a stale branch name without restoring a same-named dirty file",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-stale-branch-"));
  try{
    await git(root,["init"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"base.txt"),"base\n");await git(root,["add","."]);await git(root,["commit","-m","Base"]);
    const initial=(await git(root,["branch","--show-current"])).stdout.trim();
    await writeFile(join(root,"obsolete-branch"),"original\n");await git(root,["add","obsolete-branch"]);await git(root,["commit","-m","Tracked file"]);
    await git(root,["branch","obsolete-branch"]);await git(root,["branch","-D","obsolete-branch"]);
    await writeFile(join(root,"obsolete-branch"),"uncommitted work\n");
    await assert.rejects(()=>sourceControlGitAction(root,{action:"branch-switch",name:"obsolete-branch"}),/invalid reference|unknown revision|pathspec|branch/i);
    assert.equal(await readFile(join(root,"obsolete-branch"),"utf8"),"uncommitted work\n");
    assert.equal((await git(root,["branch","--show-current"])).stdout.trim(),initial);
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// git follows a refusal with hint: lines for a person at a terminal (the commands to run next, the setting that turns the hint off);
// an environment's Git actions fail with git's reason alone, as the local ones do.
test("a Git action git refuses fails with git's reason, without the hints git adds for a terminal",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-hints-"));
  try{
    await git(root,["init","-b","main"]);await git(root,["config","user.email","trebell@example.test"]);await git(root,["config","user.name","Trebell Test"]);
    await writeFile(join(root,"base.txt"),"base\n");await git(root,["add","."]);await git(root,["commit","-m","Base"]);
    await assert.rejects(()=>sourceControlGitAction(root,{action:"branch-create",name:"bad..name"}),{message:"fatal: 'bad..name' is not a valid branch name"});
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
  const diverged="hint: Diverging branches can't be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\nhint:\nhint: or:\nhint:\nhint: \tgit rebase\nhint:\nhint: Disable this message with \"git config set advice.diverging false\"\nfatal: Not possible to fast-forward, aborting.\n";
  const executor={
    run:async(command,args)=>{
      if(command!=="git")return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
      if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main [ahead 1, behind 1]\n",stderr:""};
      if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
      if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(args[0]==="pull")return {ok:false,code:128,stdout:"",stderr:diverged};
      return {ok:false,code:1,stdout:"",stderr:"unexpected git "+args.join(" ")};
    },
  };
  await assert.rejects(()=>withSourceControlExecutor(executor,()=>sourceControlGitAction("/srv/app",{action:"pull"})),{message:"This branch and its upstream have diverged, each with commits the other does not have."});
});

// Without an executor too, git answers in English whatever the person's locale (and a hint in color is still a hint).
test("a Git action git refuses says the same under a German locale and with hints in color",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-git-locale-"));const work=join(root,"work");
  try{
    await git(root,["init","-b","main","work"]);await git(work,["config","user.email","trebell@example.test"]);await git(work,["config","user.name","Trebell Test"]);
    await writeFile(join(work,"base.txt"),"base\n");await git(work,["add","."]);await git(work,["commit","-m","Base"]);
    await withGermanColoredGit(join(root,"locale"),async()=>{
      await assert.rejects(()=>sourceControlGitAction(work,{action:"branch-create",name:"bad..name"}),{message:"fatal: 'bad..name' is not a valid branch name"});
      await assert.rejects(()=>sourceControlGitAction(work,{action:"pull"}),{message:"This branch has no upstream yet. Push it first to create one."});
    });
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}
});

// A revert or a stack rebase stops on a conflict in a temporary worktree that is removed before the panel shows why, so the hints'
// commands (git revert --continue, git rebase --continue) cannot be followed: the error is git's reason with the conflicts it
// reported, as every Git refusal in the panel reads. A checkout gh passes git's refusal through reads the same way.
const githubRepository=(answer,head="main")=>({
  run:async(command,args,options={})=>{
    if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(command==="git"&&args[0]==="branch"&&args[1]==="--show-current")return {ok:true,code:0,stdout:head+"\n",stderr:""};
    if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\nlayer-one\nlayer-two\n",stderr:""};
    if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/"+head+"\n",stderr:""};
    if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## "+head+"...origin/"+head+"\n",stderr:""};
    if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
    if(command==="git"&&args[0]==="worktree"&&args[1]==="list")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/"+head+"\n",stderr:""};
    return answer(command,args,options)||{ok:true,code:0,stdout:"",stderr:""};
  },
});
const hinted=(lines,disable)=>[...lines.map(line=>"hint: "+line),"hint: Disable this message with \"git config set advice."+disable+" false\""].join("\n")+"\n";
test("a revert, a stack rebase or a checkout git refuses fails with git's reason and its conflicts, without the hints for a terminal",async()=>{
  const conflict="Auto-merging src/payments.js\nCONFLICT (content): Merge conflict in src/payments.js\n";
  const revert=githubRepository((command,args)=>{
    // No branch has the revert's new name.
    if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--verify")return {ok:false,code:1,stdout:"",stderr:""};
    if(command==="gh"&&args[0]==="pr"&&args[1]==="view")return {ok:true,code:0,stdout:JSON.stringify({number:7,title:"Feature",state:"MERGED",mergedAt:"2026-09-20T10:00:00Z",mergeCommit:{oid:"merge123"},baseRefName:"main"}),stderr:""};
    if(command==="git"&&args[0]==="rev-list")return {ok:true,code:0,stdout:"merge123 parent1\n",stderr:""};
    if(command==="git"&&args[0]==="revert")return {ok:false,code:1,stdout:conflict,stderr:"error: could not revert merge123... Feature\n"+hinted(["After resolving the conflicts, mark them with","\"git add/rm <pathspec>\", then run","\"git revert --continue\".","You can instead skip this commit with \"git revert --skip\".","To abort and get back to the state before \"git revert\",","run \"git revert --abort\"."],"mergeConflict")};
  });
  await assert.rejects(()=>withSourceControlExecutor(revert,()=>revertPullRequest("/srv/app",7,{provider:"github"})),{message:"error: could not revert merge123... Feature\nCONFLICT (content): Merge conflict in src/payments.js"});
  const stack={id:900,number:42,open:true,base:{ref:"main"},pull_requests:[{number:1,title:"Layer one",state:"open",head:{ref:"layer-one",sha:"old1"},base:{ref:"main",sha:"base0"},html_url:"https://github.com/acme/widget/pull/1"},{number:2,title:"Layer two",state:"open",head:{ref:"layer-two",sha:"old2"},base:{ref:"layer-one",sha:"old1"},html_url:"https://github.com/acme/widget/pull/2"}]};
  const rebase=githubRepository((command,args)=>{
    if(command==="gh"&&args[0]==="api"){
      const path=args.find(value=>String(value).startsWith("repos/acme/widget/"))||"";
      if(path==="repos/acme/widget/pulls/2")return {ok:true,code:0,stdout:JSON.stringify({number:2,state:"open",head:{ref:"layer-two",sha:"old2"},base:{ref:"layer-one",sha:"old1"},stack:{number:42,size:2,position:2,base:{ref:"main",sha:"base0"}}}),stderr:""};
      if(path==="repos/acme/widget/stacks/42")return {ok:true,code:0,stdout:JSON.stringify(stack),stderr:""};
    }
    if(command==="git"&&args[0]==="rev-parse"&&args[1]==="refs/remotes/origin/main")return {ok:true,code:0,stdout:"base-new\n",stderr:""};
    if(command==="git"&&args[0]==="rebase"&&args[1]==="--onto")return {ok:false,code:1,stdout:conflict,stderr:"error: could not apply old1... Layer one\n"+hinted(["Resolve all conflicts manually, mark them as resolved with","\"git add/rm <conflicted_files>\", then run \"git rebase --continue\".","You can instead skip this commit: run \"git rebase --skip\".","To abort and get back to the state before \"git rebase\", run \"git rebase --abort\"."],"mergeConflict")+"Could not apply old1... Layer one\n"};
  },"layer-two");
  // The stack's conflict is said in Trebell's words since 2026-10-31 (it read "Stack rebase stopped at PR #1: <reason>"): the layer, what it
  // conflicts with, what was left alone, then git's reason as before.
  await assert.rejects(()=>withSourceControlExecutor(rebase,()=>rebasePullRequestStack("/srv/app",2,{provider:"github"})),{message:"#1 conflicts with main as it is now, so it and the layers above it were not changed: error: could not apply old1... Layer one\nCould not apply old1... Layer one\nCONFLICT (content): Merge conflict in src/payments.js"});
  const checkout=githubRepository((command,args)=>{
    if(command==="gh"&&args[0]==="pr"&&args[1]==="checkout")return {ok:false,code:1,stdout:"",stderr:"fatal: 'feature/x' is not a valid branch name\n"+hinted(["See `man git check-ref-format`"],"refSyntax")+"failed to run git: exit status 128\n"};
  });
  await assert.rejects(()=>withSourceControlExecutor(checkout,()=>checkoutPullRequest("/srv/app",9,{provider:"github"})),{message:"fatal: 'feature/x' is not a valid branch name\nfailed to run git: exit status 128"});
});

test("Bitbucket REST auth and requests come from the environment executor",async()=>{
  const requests=[];
  const executor={
    run:async(command,args)=>{
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://bitbucket.org/acme/widget.git (fetch)\norigin\thttps://bitbucket.org/acme/widget.git (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    },
    env:async()=>({TREBELL_BITBUCKET_ACCESS_TOKEN:"remote-token"}),
    request:async(url,options)=>{
      requests.push({url:String(url),authorization:options.headers?.Authorization});
      return {ok:true,status:200,text:JSON.stringify({values:[{id:9,title:"Remote BB PR",state:"OPEN",links:{html:{href:"https://bitbucket.org/acme/widget/pull-requests/9"}},source:{branch:{name:"feature"}},destination:{branch:{name:"main"}},author:{display_name:"Dev"}}]})};
    },
  };
  const result=await withSourceControlExecutor(executor,()=>listPullRequests("/srv/app"));
  assert.equal(result.provider,"bitbucket");
  assert.equal(result.items[0].number,9);
  assert.equal(requests.length,1);
  assert.equal(requests[0].authorization,"Bearer remote-token");
  assert.match(requests[0].url,/api\.bitbucket\.org\/2\.0\/repositories\/acme\/widget\/pullrequests/);
});

test("Bitbucket prefers the scoped secret broker over generic environment access",async()=>{
  const scopes=[],requests=[];const executor={
    run:async(command,args)=>{
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://bitbucket.org/acme/widget.git (fetch)\norigin\thttps://bitbucket.org/acme/widget.git (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command"};
    },
    secretValues:async scope=>{scopes.push(scope);return {TREBELL_BITBUCKET_ACCESS_TOKEN:"broker-token"}},
    env:async()=>{throw new Error("generic environment reader must not be used when a broker is present")},
    request:async(url,options)=>{requests.push({url:String(url),authorization:options.headers?.Authorization});return {ok:true,status:200,text:JSON.stringify({values:[]})}},
  };
  const result=await withSourceControlExecutor(executor,()=>listPullRequests("/srv/app"));assert.equal(result.provider,"bitbucket");assert.deepEqual(scopes,["source-control.bitbucket"]);assert.equal(requests[0].authorization,"Bearer broker-token");
});

test("GitHub PR editing, comment editing and waiting workflow approval use real CLI/API actions",async()=>{
  const calls=[];const stdinCalls=[];
  const gitResult=(args)=>{
    if(args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
    if(args[0]==="branch")return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
    if(args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
    if(args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
    if(args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
    if(args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
    return null;
  };
  const executor={
    run:async(command,args,options={})=>{
      calls.push({command,args:[...args],cwd:options.cwd});
      if(command==="git"){const result=gitResult(args);if(result)return result}
      if(command==="gh"&&args[0]==="pr"&&args[1]==="edit")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="gh"&&args[0]==="pr"&&args[1]==="view"){
        const fields=args[args.indexOf("--json")+1]||"";
        if(fields==="headRefOid")return {ok:true,code:0,stdout:JSON.stringify({headRefOid:"head123"}),stderr:""};
        return {ok:true,code:0,stdout:JSON.stringify({number:7,title:"Remote PR",body:"Body",state:"OPEN",url:"https://github.com/acme/widget/pull/7",headRefName:"feature",headRefOid:"head123",baseRefName:"main",comments:[{id:"55",body:"Mine",author:{login:"me"}}],reviews:[],files:[],commits:[]}),stderr:""};
      }
      if(command==="gh"&&args[0]==="api"&&args.includes("repos/acme/widget/actions/runs")){
        return {ok:true,code:0,stdout:JSON.stringify({workflow_runs:[
          {id:101,name:"CI",status:"action_required",conclusion:null,html_url:"https://github.com/acme/widget/actions/runs/101"},
          {id:102,name:"Done",status:"completed",conclusion:"success"},
        ]}),stderr:""};
      }
      if(command==="gh"&&args[0]==="api"&&args.includes("repos/acme/widget/pulls/7/files?per_page=30&page=1")){
        return {ok:true,code:0,stdout:JSON.stringify([{filename:"src/payments.js",previous_filename:null,status:"modified",patch:"@@ -1 +1 @@\n-old\n+new",additions:1,deletions:1,changes:2,sha:"blob123",blob_url:"https://github.com/acme/widget/blob/blob123/src/payments.js",raw_url:"https://github.com/acme/widget/raw/blob123/src/payments.js"}]),stderr:""};
      }
      if(command==="gh"&&args[0]==="api"&&args.includes("repos/acme/widget/pulls/7"))return {ok:true,code:0,stdout:JSON.stringify({number:7,state:"open",head:{ref:"feature",sha:"head123"},base:{ref:"main",sha:"base123"}}),stderr:""};
      if(command==="gh"&&args[0]==="api"&&args.includes("user"))return {ok:true,code:0,stdout:"me\n",stderr:""};
      if(command==="gh"&&args[0]==="api"&&args.includes("repos/acme/widget/actions/runs/101/approve"))return {ok:true,code:0,stdout:"",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected command "+command+" "+args.join(" ")};
    },
    runStdin:async(command,args,input,options={})=>{
      stdinCalls.push({command,args:[...args],input,cwd:options.cwd});
      return {ok:true,code:0,stdout:"{}",stderr:""};
    },
  };
  await withSourceControlExecutor(executor,()=>editPullRequest("/srv/app",7,{provider:"github",title:"Updated title",body:"Updated body"}));
  assert.equal(calls.some(call=>call.command==="gh"&&call.args.join(" ").includes("pr edit 7 --title Updated title --body Updated body")),true);
  // A field that is not given is left as the host has it: a new title alone must not rewrite the description, and the reverse.
  const editArgs=()=>calls.filter(call=>call.command==="gh"&&call.args[1]==="edit").at(-1).args;
  await withSourceControlExecutor(executor,()=>editPullRequest("/srv/app",7,{provider:"github",title:"Only the title"}));
  assert.deepEqual(editArgs(),["pr","edit","7","--title","Only the title"]);
  await withSourceControlExecutor(executor,()=>editPullRequest("/srv/app",7,{provider:"github",body:"First line\n\n- second line"}));
  assert.deepEqual(editArgs(),["pr","edit","7","--body","First line\n\n- second line"]);
  await assert.rejects(()=>withSourceControlExecutor(executor,()=>editPullRequest("/srv/app",7,{provider:"github"})),/new title or description/);
  await assert.rejects(()=>withSourceControlExecutor(executor,()=>editPullRequest("/srv/app",7,{provider:"github",title:"  "})),/title is required/);

  await withSourceControlExecutor(executor,()=>editPullRequestComment("/srv/app",7,55,"Edited comment",{provider:"github"}));
  assert.equal(stdinCalls.length,1);
  assert.equal(stdinCalls[0].command,"gh");
  assert.equal(stdinCalls[0].args.includes("repos/acme/widget/issues/comments/55"),true);
  assert.deepEqual(JSON.parse(stdinCalls[0].input),{body:"Edited comment"});

  const detail=await withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",7,{provider:"github"}));
  // The detail reads whether auto-merge is on and who was asked to review, so the panel can show both.
  const viewFields=calls.find(call=>call.command==="gh"&&call.args[1]==="view"&&call.args[call.args.indexOf("--json")+1]!=="headRefOid").args;
  assert.deepEqual(viewFields[viewFields.indexOf("--json")+1].split(",").filter(field=>["autoMergeRequest","reviewRequests"].includes(field)),["autoMergeRequest","reviewRequests"]);
  assert.deepEqual(detail.item.awaitingWorkflowApproval.map(run=>run.id),[101]);
  assert.equal(detail.item.comments[0].canEdit,true);
  assert.equal(detail.item.files[0].path,"src/payments.js");
  assert.match(detail.item.files[0].patch,/\+new/);
  const approval=await withSourceControlExecutor(executor,()=>approvePullRequestWorkflows("/srv/app",7,{provider:"github"}));
  assert.equal(approval.approved,1);
  assert.equal(calls.some(call=>call.args.includes("repos/acme/widget/actions/runs/101/approve")),true);
});

// gh pr view gives each comment its GraphQL node id, which GitHub's REST comment path does not take (it answers 404): an own comment
// opened from the pull request page is edited through GraphQL by that id, and a comment number still goes through REST.
test("a GitHub comment is edited by the id gh gives it: a node id through GraphQL, a number through REST",async()=>{
  const sent=[];
  const executor=sourceFixtureExecutor("https://github.com/acme/widget.git",{
    extraStdin:async(command,args,input)=>{
      sent.push({command,args:[...args],input});
      if(command==="gh"&&args[1]==="graphql"){
        const {variables}=JSON.parse(input);
        if(variables.body==="Not mine")return {ok:true,code:0,stdout:JSON.stringify({data:{updateIssueComment:null},errors:[{type:"FORBIDDEN",message:"Resource not accessible by integration"}]}),stderr:""};
        return {ok:true,code:0,stdout:JSON.stringify({data:{updateIssueComment:{issueComment:{id:variables.id}}}}),stderr:""};
      }
      if(command==="gh"&&args.some(arg=>/^repos\/acme\/widget\/issues\/comments\/\d+$/.test(arg)))return {ok:true,code:0,stdout:"{}",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"gh: Not Found (HTTP 404)"};
    },
  });
  const edit=(id,body)=>withSourceControlExecutor(executor,()=>editPullRequestComment("/srv/app",7,id,body,{provider:"github"}));
  assert.deepEqual(await edit("IC_kwDOAbc123","Edited\n\n- second line"),{ok:true,provider:"github"});
  assert.deepEqual(sent[0].args,["api","graphql","--method","POST","--input","-","--header","Content-Type: application/json"]);
  const request=JSON.parse(sent[0].input);
  assert.match(request.query,/updateIssueComment\(input: \{id: \$id, body: \$body\}\)/);
  assert.deepEqual(request.variables,{id:"IC_kwDOAbc123",body:"Edited\n\n- second line"});
  assert.deepEqual(await edit("1234567","By number"),{ok:true,provider:"github"});
  assert.equal(sent[1].args.includes("repos/acme/widget/issues/comments/1234567"),true);
  assert.deepEqual(JSON.parse(sent[1].input),{body:"By number"});
  // GraphQL turns an edit down with errors beside the data, though gh itself may end well: the edit fails with GitHub's words.
  await assert.rejects(()=>edit("IC_kwDOOther9","Not mine"),{message:"Resource not accessible by integration"});
});

// A GitHub pull request read through gh and GitHub's REST API: gh pr view answers `view`, and an api path the test does not know is
// one GitHub has no answer for.
function githubPullRequest(view,api={}){
  const asked=[];
  const executor=sourceFixtureExecutor("https://github.com/acme/widget.git",{
    extraRun:async(command,args)=>{
      if(command==="gh"&&args[0]==="pr"&&args[1]==="view")return {ok:true,code:0,stdout:JSON.stringify(view),stderr:""};
      if(command==="gh"&&args[0]==="api"&&args[1]==="user")return {ok:true,code:0,stdout:"me\n",stderr:""};
      const path=command==="gh"&&args[0]==="api"?args.find(arg=>String(arg).startsWith("repos/")):null;
      if(path)asked.push(path);
      if(path&&Object.hasOwn(api,path))return {ok:true,code:0,stdout:JSON.stringify(api[path]),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"gh: Not Found (HTTP 404)"};
    },
  });
  return {asked,detail:()=>withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",7,{provider:"github"}))};
}
const githubView={number:7,title:"Feature",body:"",state:"OPEN",url:"https://github.com/acme/widget/pull/7",headRefName:"feature",headRefOid:"head7",baseRefName:"main",comments:[],reviews:[],files:[],commits:[]};

// gh marks a comment someone hid on GitHub (as spam, off-topic, outdated or resolved) isMinimized, and GitHub's page collapses it: the
// pull request's conversation here leaves it out.
test("a GitHub pull request's conversation leaves out the comments hidden on GitHub",async()=>{
  const {detail}=githubPullRequest({...githubView,comments:[
    {id:"IC_kwDOshown",body:"Looks good",author:{login:"ada"},isMinimized:false,minimizedReason:""},
    {id:"IC_kwDOspam",body:"Cheap watches here",author:{login:"spammer"},isMinimized:true,minimizedReason:"SPAM"},
    {id:"IC_kwDOstale",body:"Fixed in the last push",author:{login:"me"},isMinimized:true,minimizedReason:"OUTDATED"},
    {id:"IC_kwDOmine",body:"Ready for another look",author:{login:"me"},isMinimized:false,minimizedReason:""},
  ]});
  const {item}=await detail();
  assert.deepEqual(item.comments.map(comment=>[comment.body,comment.canEdit]),[["Looks good",false],["Ready for another look",true]]);
});

// A fork's pull request from a branch named like the checkout's (main, often) is listed with the repository's own. Each listed pull
// request says whether its head is in another repository than the one its branch is pushed to (origin here, where nothing else is set),
// as far as its host tells: GitHub by the head's owner (gh lists an upstream's pull requests while origin is the person's fork), GitLab
// by the id of the merge request's source project, Forgejo and Bitbucket by the head's repository, Azure DevOps by the fork it comes
// from. The branch's own is then its pull request, as the sidebar's sweep finds it (pr-link-utils pullRequestForBranch).
test("each listed pull request says whether its head is in another repository than the one its branch is pushed to, so a fork's is not the branch's own",async()=>{
  const listed=async(remoteUrl,provider,answers)=>{
    const executor=sourceFixtureExecutor(remoteUrl,{extraRun:async(command,args)=>answers.run?.(command,args)||{ok:false,code:1,stdout:"",stderr:"unexpected command"},extraStdin:async(command,args)=>answers.stdin?.(command,args)||{ok:false,code:1,stdout:"",stderr:"unexpected command"}});
    if(answers.request){executor.env=async()=>({TREBELL_BITBUCKET_ACCESS_TOKEN:"fixture-token"});executor.request=answers.request}
    const result=await withSourceControlExecutor(executor,()=>listPullRequests("/srv/app",{provider}));
    return {marks:result.items.map(item=>[item.number,item.headInOtherRepository]),own:pullRequestForBranch("main",result.items)?.number??null};
  };
  const ok=value=>({ok:true,code:0,stdout:JSON.stringify(value),stderr:""});
  const ghList=owners=>({run:(command,args)=>{
    if(command!=="gh"||args[1]!=="list")return null;
    assert.equal(args[args.indexOf("--json")+1].split(",").includes("headRepositoryOwner"),true);
    return ok(owners.map(([number,login])=>({number,title:"PR "+number,state:"OPEN",headRefName:"main",baseRefName:"main",...(login?{headRepositoryOwner:{login}}:{})})));
  }});
  assert.deepEqual(await listed("https://github.com/acme/widget.git","github",ghList([[5,"stranger"],[6,"Acme"],[7,null]])),{marks:[[5,true],[6,false],[7,false]],own:6});
  assert.deepEqual(await listed("git@github.com:me/widget.git","github",ghList([[8,"acme"],[9,"me"]])),{marks:[[8,true],[9,false]],own:9});
  // GitLab names a merge request's source project by its id, so the id of the project the branch is pushed to (origin's here) is read
  // once: a merge request from another project is another's, whichever project's list glab gave.
  const mergeRequest=(iid,source,target,project="acme/widget")=>({iid,title:"MR "+iid,state:"opened",source_branch:"main",target_branch:"main",source_project_id:source,target_project_id:target,web_url:`https://gitlab.com/${project}/-/merge_requests/${iid}`});
  const projects={"projects/acme%2Fwidget":{id:10,path_with_namespace:"acme/widget"},"projects/me%2Fwidget":{id:20,path_with_namespace:"me/widget"}};
  const glabList=items=>({run:(command,args)=>command!=="glab"?null:args[1]==="list"?ok(items):args[0]==="api"&&projects[args[1]]?ok(projects[args[1]]):null});
  assert.deepEqual(await listed("https://gitlab.com/acme/widget.git","gitlab",glabList([mergeRequest(3,20,10),mergeRequest(4,10,10)])),{marks:[[3,true],[4,false]],own:4});
  assert.deepEqual(await listed("https://gitlab.com/me/widget.git","gitlab",glabList([mergeRequest(5,30,10,"acme/widget"),mergeRequest(6,20,10,"acme/widget")])),{marks:[[5,true],[6,false]],own:6},
    "glab listed the project's merge requests while origin is the person's fork: a stranger's fork's from a branch of the same name is not the branch's own");
  const forgejo={run:(command,args)=>command==="tea"&&args[0]==="login"?ok([{name:"forge",url:"https://forge.example",ssh_host:"forge.example",user:"ada",default:"true"}]):null,
    stdin:(command,args)=>command==="tea"?{...teaAnswer("200 OK",[{number:11,title:"Fork",state:"open",head:{ref:"main",repo:{full_name:"stranger/widget"}},base:{ref:"main",repo:{full_name:"acme/widget"}}},{number:12,title:"Own",state:"open",head:{ref:"main",repo:{full_name:"acme/widget"}},base:{ref:"main",repo:{full_name:"Acme/Widget"}}}])}:null};
  assert.deepEqual(await listed("https://forge.example/acme/widget.git","forgejo",forgejo),{marks:[[11,true],[12,false]],own:12});
  const bitbucket={request:async()=>({ok:true,status:200,text:JSON.stringify({values:[
    {id:21,title:"Fork",state:"OPEN",source:{branch:{name:"main"},repository:{full_name:"stranger/widget"}},destination:{branch:{name:"main"},repository:{full_name:"acme/widget"}}},
    {id:22,title:"Own",state:"OPEN",source:{branch:{name:"main"},repository:{full_name:"acme/widget"}},destination:{branch:{name:"main"},repository:{full_name:"acme/widget"}}},
  ]})})};
  assert.deepEqual(await listed("https://bitbucket.org/acme/widget.git","bitbucket",bitbucket),{marks:[[21,true],[22,false]],own:22});
  const azure={run:(command,args)=>command==="az"&&args.slice(0,3).join(" ")==="repos pr list"?ok([
    {pullRequestId:31,title:"Fork",status:"active",sourceRefName:"refs/heads/main",targetRefName:"refs/heads/main",forkSource:{name:"refs/heads/main",repository:{name:"widget-fork"}}},
    {pullRequestId:32,title:"Own",status:"active",sourceRefName:"refs/heads/main",targetRefName:"refs/heads/main"},
  ]):null};
  assert.deepEqual(await listed("https://dev.azure.com/acme/project/_git/widget","azure-devops",azure),{marks:[[31,true],[32,false]],own:32});
});

// The fork workflow a first push follows: origin is the project (acme/widget), and the person's branches go to their fork (me/widget),
// set as remote.pushDefault, or for one branch as its pushRemote. The person's own pull request runs from me:feature into acme:main,
// and is the branch's own (the sidebar's and the Git panel's Branch PR), while a stranger's from a branch of the same name is not.
// A branch pushed to origin (main, with a pushRemote of its own) has its own pull request in acme/widget. git is real; gh answers here.
test("a pull request is the branch's own when its head is in the repository the branch is pushed to, a fork's in the fork workflow",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-fork-own-pr-")),checkout=join(root,"checkout");
  try{
    await mkdir(checkout);await git(checkout,["init","-b","main"]);await git(checkout,["config","user.email","trebell@example.test"]);await git(checkout,["config","user.name","Trebell Test"]);
    await writeFile(join(checkout,"a.txt"),"a\n");await git(checkout,["add","a.txt"]);await git(checkout,["commit","-m","a"]);
    await git(checkout,["remote","add","origin","https://github.com/acme/widget.git"]);await git(checkout,["remote","add","fork","git@github.com:me/widget.git"]);
    await git(checkout,["config","remote.pushDefault","fork"]);await git(checkout,["switch","-c","feature"]);
    const pull=(number,headRefName,owner,name="widget")=>({number,title:"PR "+number,state:"OPEN",headRefName,baseRefName:"main",headRepositoryOwner:{login:owner},headRepository:{name}});
    const listed=[pull(12,"feature","me"),pull(13,"feature","stranger"),pull(14,"main","me"),pull(15,"main","acme")];
    const local=createNativeSourceControlExecutor(),asked=[];
    const executor={...local,run:async(command,args,options)=>{
      if(command!=="gh")return local.run(command,args,options);
      if(args[0]==="pr"&&args[1]==="list"){asked.push(args[args.indexOf("--json")+1]);return {ok:true,code:0,stdout:JSON.stringify(listed),stderr:""}}
      return {ok:false,code:1,stdout:"",stderr:"gh: Not Found (HTTP 404)"};
    }};
    const marks=async()=>{
      const result=await withSourceControlExecutor(executor,()=>listPullRequests(checkout,{provider:"github"}));
      return {marks:result.items.map(item=>[item.number,item.headInOtherRepository]),feature:pullRequestForBranch("feature",result.items)?.number??null,main:pullRequestForBranch("main",result.items)?.number??null};
    };
    // Both branches go to the fork: the person's pull requests are their branches' own.
    assert.deepEqual(await marks(),{marks:[[12,false],[13,true],[14,false],[15,true]],feature:12,main:14});
    assert.ok(asked.every(fields=>fields.split(",").includes("headRepository")&&fields.split(",").includes("headRepositoryOwner")),"gh is asked for the head's repository and owner");
    // main is pushed to origin (its own pushRemote): its pull request is the project's own branch's, and the fork's main is another's.
    await git(checkout,["config","branch.main.pushRemote","origin"]);
    assert.deepEqual(await marks(),{marks:[[12,false],[13,true],[14,true],[15,false]],feature:12,main:15});
    // With nothing set, every branch goes to origin, as before.
    await git(checkout,["config","--unset","remote.pushDefault"]);await git(checkout,["config","--unset","branch.main.pushRemote"]);
    assert.deepEqual(await marks(),{marks:[[12,true],[13,true],[14,true],[15,false]],feature:null,main:15});
  }finally{await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})}
});

// GitHub can leave some files of a large pull request without their patch on a page of 100, counting them as 0 lines added and 0
// removed; at 30 to a page, its own page size, every file keeps its patch. Here a page of 100 answers so, and pages of 30 answer whole.
test("a GitHub pull request's files are read 30 to a page, so each keeps its patch and its line counts",async()=>{
  const file=index=>({filename:`src/file-${index}.js`,status:"modified",patch:`@@ -1 +1,2 @@\n-old ${index}\n+new ${index}\n+more ${index}`,additions:2,deletions:1,changes:3});
  const all=Array.from({length:31},(_,index)=>file(index+1)),withoutPatch=entry=>({...entry,patch:undefined,additions:0,deletions:0,changes:0});
  const {asked,detail}=githubPullRequest(githubView,{
    "repos/acme/widget/pulls/7/files?per_page=100&page=1":all.map((entry,index)=>index%3?entry:withoutPatch(entry)),
    "repos/acme/widget/pulls/7/files?per_page=30&page=1":all.slice(0,30),
    "repos/acme/widget/pulls/7/files?per_page=30&page=2":all.slice(30),
  });
  const {item}=await detail();
  assert.equal(item.files.length,31);
  assert.deepEqual(item.files.filter(entry=>!entry.patch||entry.additions!==2||entry.deletions!==1).map(entry=>entry.path),[]);
  assert.deepEqual(asked.filter(path=>path.includes("/files?")),["repos/acme/widget/pulls/7/files?per_page=30&page=1","repos/acme/widget/pulls/7/files?per_page=30&page=2"]);
});

// The revert's branch is Trebell's own, and goes once the pull request is open, while it is at the revert's commit (update-ref -d with
// that commit), never with git branch -D.
test("GitHub revert PR uses an isolated worktree and cleans it after opening the revert PR",async()=>{
  const calls=[],start="4".repeat(40),revertCommit="5".repeat(40);
  const executor={
    run:async(command,args,options={})=>{
      calls.push({command,args:[...args],cwd:options.cwd});
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      // No branch has the revert's new name; origin/main is at start, and the revert's worktree at its commit once it is made.
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--verify")return args[3]==="origin/main^{commit}"?{ok:true,code:0,stdout:start+"\n",stderr:""}:args[3]==="HEAD^{commit}"&&options.cwd!=="/srv/app"?{ok:true,code:0,stdout:revertCommit+"\n",stderr:""}:{ok:false,code:1,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="update-ref")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="branch"&&args[1]==="--show-current")return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## main...origin/main\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree"&&args[1]==="list")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD abc\nbranch refs/heads/main\n",stderr:""};
      if(command==="gh"&&args[0]==="pr"&&args[1]==="view")return {ok:true,code:0,stdout:JSON.stringify({number:7,title:"Feature",state:"MERGED",mergedAt:"2026-09-20T10:00:00Z",mergeCommit:{oid:"merge123"},baseRefName:"main"}),stderr:""};
      if(command==="git"&&args[0]==="fetch")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="worktree"&&args[1]==="add")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="rev-list")return {ok:true,code:0,stdout:"merge123 parent1 parent2\n",stderr:""};
      if(command==="git"&&args[0]==="revert")return {ok:true,code:0,stdout:"reverted",stderr:""};
      if(command==="git"&&args[0]==="push")return {ok:true,code:0,stdout:"pushed",stderr:""};
      if(command==="gh"&&args[0]==="pr"&&args[1]==="create")return {ok:true,code:0,stdout:"https://github.com/acme/widget/pull/8\n",stderr:""};
      if(command==="git"&&args[0]==="worktree"&&args[1]==="remove")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="branch"&&args[1]==="-D")return {ok:true,code:0,stdout:"",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected "+command+" "+args.join(" ")};
    },
  };
  const result=await withSourceControlExecutor(executor,()=>revertPullRequest("/srv/app",7,{provider:"github"}));
  assert.equal(result.url,"https://github.com/acme/widget/pull/8");
  const added=calls.find(call=>call.command==="git"&&call.args[0]==="worktree"&&call.args[1]==="add");
  assert.ok(added);
  assert.equal(added.args.includes("origin/main"),true);
  const reverted=calls.find(call=>call.command==="git"&&call.args[0]==="revert");
  assert.deepEqual(reverted.args.slice(0,4),["revert","-m","1","--no-edit"]);
  assert.equal(reverted.args.at(-1),"merge123");
  assert.equal(calls.some(call=>call.command==="git"&&call.args[0]==="worktree"&&call.args[1]==="remove"),true);
  assert.ok(calls.some(call=>call.command==="git"&&call.args.join(" ")==="update-ref -d refs/heads/"+result.branch+" "+revertCommit&&call.cwd==="/srv/app"),JSON.stringify(calls));
  assert.equal(calls.some(call=>call.command==="git"&&call.args[0]==="branch"&&call.args[1]==="-D"),false);
});

test("GitHub native stack details use REST membership and stacked merges use merge-async",async()=>{
  const calls=[];const stdinCalls=[];
  const executor={
    run:async(command,args,options={})=>{
      calls.push({command,args:[...args],cwd:options.cwd});
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"layer-two\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\nlayer-one\nlayer-two\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/layer-two\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## layer-two...origin/layer-two\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD old2\nbranch refs/heads/layer-two\n",stderr:""};
      if(command==="gh"&&args[0]==="pr"&&args[1]==="view")return {ok:true,code:0,stdout:JSON.stringify({number:2,title:"Layer two",body:"",state:"OPEN",url:"https://github.com/acme/widget/pull/2",headRefName:"layer-two",headRefOid:"old2",baseRefName:"layer-one",comments:[],reviews:[],files:[],commits:[]}),stderr:""};
      if(command==="gh"&&args[0]==="api"){
        const path=args.find(value=>String(value).startsWith("repos/acme/widget/"))||"";
        if(path==="repos/acme/widget/pulls/2")return {ok:true,code:0,stdout:JSON.stringify({number:2,state:"open",head:{ref:"layer-two",sha:"old2"},base:{ref:"layer-one",sha:"old1"},stack:{number:42,size:3,position:2,base:{ref:"main",sha:"base0"}}}),stderr:""};
        if(path==="repos/acme/widget/stacks/42")return {ok:true,code:0,stdout:JSON.stringify({id:900,number:42,open:true,base:{ref:"main"},pull_requests:[
          {number:1,title:"Layer one",state:"open",head:{ref:"layer-one",sha:"old1"},base:{ref:"main",sha:"base0"},html_url:"https://github.com/acme/widget/pull/1"},
          {number:2,title:"Layer two",state:"open",head:{ref:"layer-two",sha:"old2"},base:{ref:"layer-one",sha:"old1"},html_url:"https://github.com/acme/widget/pull/2"},
          {number:3,title:"Layer three",state:"open",head:{ref:"layer-three",sha:"old3"},base:{ref:"layer-two",sha:"old2"},html_url:"https://github.com/acme/widget/pull/3"},
        ]}),stderr:""};
        if(path==="repos/acme/widget/actions/runs")return {ok:true,code:0,stdout:JSON.stringify({workflow_runs:[]}),stderr:""};
      }
      return {ok:false,code:1,stdout:"",stderr:"unexpected "+command+" "+args.join(" ")};
    },
    runStdin:async(command,args,input,options={})=>{
      stdinCalls.push({command,args:[...args],input,cwd:options.cwd});
      if(command==="gh"&&args.includes("repos/acme/widget/pulls/2/merge-async"))return {ok:true,code:0,stdout:JSON.stringify({status:"pending",details:{uuid:"merge-uuid"}}),stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected stdin"};
    },
  };
  const detail=await withSourceControlExecutor(executor,()=>pullRequestDetail("/srv/app",2,{provider:"github"}));
  assert.equal(detail.item.stack.number,42);assert.equal(detail.item.stack.position,2);assert.equal(detail.item.stack.layers.length,3);
  const merged=await withSourceControlExecutor(executor,()=>mergePullRequest("/srv/app",2,{provider:"github",method:"squash"}));
  assert.equal(merged.stack,true);assert.equal(merged.async,true);assert.equal(merged.request.details.uuid,"merge-uuid");
  assert.equal(stdinCalls.some(call=>call.args.includes("repos/acme/widget/pulls/2/merge-async")),true);
  assert.deepEqual(JSON.parse(stdinCalls.find(call=>call.args.includes("repos/acme/widget/pulls/2/merge-async")).input),{sha:"old2",merge_method:"squash",merge_action:"default"});
});

test("GitHub stack rebase cascades in a temporary worktree with force-with-lease",async()=>{
  const calls=[];let headReads=0;
  const stackResponse={id:900,number:42,open:true,base:{ref:"main"},pull_requests:[
    {number:1,title:"Layer one",state:"open",head:{ref:"layer-one",sha:"old1"},base:{ref:"main",sha:"base0"},html_url:"https://github.com/acme/widget/pull/1"},
    {number:2,title:"Layer two",state:"open",head:{ref:"layer-two",sha:"old2"},base:{ref:"layer-one",sha:"old1"},html_url:"https://github.com/acme/widget/pull/2"},
  ]};
  const executor={
    run:async(command,args,options={})=>{
      calls.push({command,args:[...args],cwd:options.cwd});
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="--show-toplevel")return {ok:true,code:0,stdout:"/srv/app\n",stderr:""};
      if(command==="git"&&args[0]==="branch")return {ok:true,code:0,stdout:"layer-two\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref"&&args.includes("refs/heads"))return {ok:true,code:0,stdout:"main\nlayer-one\nlayer-two\n",stderr:""};
      if(command==="git"&&args[0]==="for-each-ref")return {ok:true,code:0,stdout:"origin/layer-two\n",stderr:""};
      if(command==="git"&&args[0]==="status")return {ok:true,code:0,stdout:"## layer-two...origin/layer-two\n",stderr:""};
      if(command==="git"&&args[0]==="remote")return {ok:true,code:0,stdout:"origin\thttps://github.com/acme/widget.git (fetch)\norigin\thttps://github.com/acme/widget.git (push)\n",stderr:""};
      if(command==="git"&&args[0]==="worktree"&&args[1]==="list")return {ok:true,code:0,stdout:"worktree /srv/app\nHEAD old2\nbranch refs/heads/layer-two\n",stderr:""};
      if(command==="gh"&&args[0]==="api"){
        const path=args.find(value=>String(value).startsWith("repos/acme/widget/"))||"";
        if(path==="repos/acme/widget/pulls/2")return {ok:true,code:0,stdout:JSON.stringify({number:2,state:"open",head:{ref:"layer-two",sha:"old2"},base:{ref:"layer-one",sha:"old1"},stack:{number:42,size:2,position:2,base:{ref:"main",sha:"base0"}}}),stderr:""};
        if(path==="repos/acme/widget/stacks/42")return {ok:true,code:0,stdout:JSON.stringify(stackResponse),stderr:""};
      }
      if(command==="git"&&args[0]==="fetch")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="refs/remotes/origin/main")return {ok:true,code:0,stdout:"base-new\n",stderr:""};
      if(command==="git"&&args[0]==="worktree"&&args[1]==="add")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="checkout")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="rebase"&&args[1]==="--onto")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="rev-parse"&&args[1]==="HEAD")return {ok:true,code:0,stdout:(++headReads===1?"new1":"new2")+"\n",stderr:""};
      if(command==="git"&&args[0]==="push")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="rebase"&&args[1]==="--abort")return {ok:true,code:0,stdout:"",stderr:""};
      if(command==="git"&&args[0]==="worktree"&&args[1]==="remove")return {ok:true,code:0,stdout:"",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected "+command+" "+args.join(" ")};
    },
  };
  const result=await withSourceControlExecutor(executor,()=>rebasePullRequestStack("/srv/app",2,{provider:"github"}));
  assert.deepEqual(result.updated.map(item=>item.newHead),["new1","new2"]);
  const checkouts=calls.filter(call=>call.command==="git"&&call.args[0]==="checkout");assert.equal(checkouts.length,2);
  assert.equal(checkouts.every(call=>call.cwd!=="/srv/app"&&String(call.cwd).includes(".trebell-stack-rebase-")),true);
  const rebases=calls.filter(call=>call.command==="git"&&call.args[0]==="rebase"&&call.args[1]==="--onto");
  assert.deepEqual(rebases[0].args,["rebase","--onto","base-new","base0"]);
  assert.deepEqual(rebases[1].args,["rebase","--onto","new1","old1"]);
  assert.equal(calls.some(call=>call.command==="git"&&call.args[0]==="merge-base"),false);
  const pushes=calls.filter(call=>call.command==="git"&&call.args[0]==="push");
  assert.equal(pushes[0].args.includes("--force-with-lease=refs/heads/layer-one:old1"),true);
  assert.equal(pushes[1].args.includes("--force-with-lease=refs/heads/layer-two:old2"),true);
  assert.equal(calls.some(call=>call.command==="git"&&call.args[0]==="worktree"&&call.args[1]==="remove"),true);
});

// A squash merge puts the lowest layer's changes on the base branch as one new commit and deletes its branch, and GitHub then bases the
// next layer on the base branch as it is: its own commits are the ones after the merged layer's last head, not after that base. Here
// git and the repositories are real (origin is a bare repository in the test's folder); only gh answers from the test.
test("a stack rebase after the lowest layer was squash-merged replays only the next layer's own commits",{timeout:300_000},async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-stack-squash-")),origin=join(root,"origin.git"),repo=join(root,"repo");
  const head=async()=>(await git(repo,["rev-parse","HEAD"])).stdout.trim();
  const commitFile=async(name,text,message)=>{await writeFile(join(repo,name),text);await git(repo,["add",name]);await git(repo,["commit","-m",message])};
  try{
    await git(root,["init","--bare","--initial-branch=main",origin]);
    await mkdir(repo);await git(repo,["init","-b","main"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
    await commitFile("app.txt","one\ntwo\nthree\n","Base");const base=await head();
    await git(repo,["remote","add","origin",origin]);await git(repo,["push","-u","origin","main"]);
    // Layer one changes a line twice; layer two, on top of it, adds a file of its own.
    await git(repo,["switch","-c","layer-one"]);await commitFile("app.txt","one\nTWO draft\nthree\n","Draft two");await commitFile("app.txt","one\nTWO\nthree\n","Settle two");
    const oneHead=await head();
    await git(repo,["switch","-c","layer-two"]);await commitFile("notes.txt","notes\n","Add notes");const twoHead=await head();
    await git(repo,["push","origin","layer-one","layer-two"]);
    // Layer one is squash-merged: main gets one commit with its whole change, and its branch goes.
    await git(repo,["switch","main"]);await git(repo,["merge","--squash","layer-one"]);await git(repo,["commit","-m","Layer one (#1)"]);const squash=await head();
    await git(repo,["push","origin","main",":layer-one"]);
    const answers={"/pulls/2":{number:2,state:"open",head:{ref:"layer-two",sha:twoHead},base:{ref:"main",sha:squash},stack:{number:42,size:2,position:2,base:{ref:"main",sha:squash}}},
      "/stacks/42":{id:900,number:42,open:true,base:{ref:"main"},pull_requests:[
        {number:1,title:"Layer one",state:"closed",merged_at:"2026-11-30T10:00:00Z",head:{ref:"layer-one",sha:oneHead},base:{ref:"main",sha:base}},
        {number:2,title:"Layer two",state:"open",head:{ref:"layer-two",sha:twoHead},base:{ref:"main",sha:squash}},
      ]}};
    const local=createNativeSourceControlExecutor(),executor={...local,run:async(command,args,options)=>{
      if(command!=="gh")return local.run(command,args,options);
      const answer=Object.entries(answers).find(([path])=>args.some(arg=>String(arg).endsWith(path)));
      return answer?{ok:true,code:0,stdout:JSON.stringify(answer[1]),stderr:""}:{ok:false,code:1,stdout:"",stderr:"gh: Not Found (HTTP 404)"};
    }};
    const result=await withSourceControlExecutor(executor,()=>rebasePullRequestStack(repo,2,{provider:"github"}));
    assert.deepEqual(result.updated.map(layer=>[layer.number,layer.oldHead]),[[2,twoHead]]);
    const pushed=(await git(origin,["rev-parse","refs/heads/layer-two"])).stdout.trim();
    assert.equal(pushed,result.updated[0].newHead);
    assert.deepEqual((await git(origin,["log","--format=%s",`${squash}..${pushed}`])).stdout.trim().split("\n"),["Add notes"]);
    assert.equal((await git(origin,["rev-parse",pushed+"^"])).stdout.trim(),squash);
    assert.equal((await git(origin,["show",pushed+":app.txt"])).stdout,"one\nTWO\nthree\n");
    assert.deepEqual(readdirSync(root).filter(name=>name.includes(".trebell-stack-rebase-")),[],"the stack's worktree is gone");
  }finally{await rm(root,{recursive:true,force:true,maxRetries:30,retryDelay:100})}
});

// git for Windows went into a junction in a worktree it removed and emptied the folder the junction points to. Source control's removes
// whose git runs on this machine (no executor, or a local one: a delegation in a named local environment removes its worktree so) keep
// it, and keep git's refusals. Everything here is in a folder the test makes under the OS temp folder, the junctions' targets too.
async function repositoryWithOutside(name){
  const root=await mkdtemp(join(tmpdir(),`trebell-source-control-${name}-`)),repo=join(root,"repo"),outside=join(root,"outside");
  await git(root,["init","repo"]);await git(repo,["config","user.email","trebell@example.test"]);await git(repo,["config","user.name","Trebell Test"]);
  await writeFile(join(repo,".gitignore"),"node_modules/\n");await writeFile(join(repo,"README.md"),"seed\n");await git(repo,["add","."]);await git(repo,["commit","-m","seed"]);
  await mkdir(outside);await writeFile(join(outside,"keep.txt"),"keep\n");
  return {root,repo,outside,main:(await git(repo,["branch","--show-current"])).stdout.trim()};
}
const outsideWhole=f=>{assert.deepEqual(readdirSync(f.outside),["keep.txt"],"the folder outside the worktree holds what it held");assert.equal(readFileSync(join(f.outside,"keep.txt"),"utf8"),"keep\n")};
test("a worktree remove through source control with git on this machine leaves the folder a junction in the worktree points to",{timeout:300_000},async()=>{
  const f=await repositoryWithOutside("remove");
  try{
    for(const [name,executor] of [["the local executor",createNativeSourceControlExecutor()],["no executor",null]]){
      const tree=join(f.root,"repo-tree"),shared=join(tree,"node_modules","shared");
      await git(f.repo,["worktree","add","-b","tree-"+(executor?"local":"none"),tree]);await mkdir(join(tree,"node_modules"));await symlink(f.outside,shared,"junction");await writeFile(join(tree,"notes.txt"),"draft\n");
      await assert.rejects(withSourceControlExecutor(executor,()=>sourceControlGitAction(f.repo,{action:"worktree-remove",path:tree})),{message:`fatal: '${tree}' contains modified or untracked files, use --force to delete it`},name);
      assert.equal(lstatSync(shared).isSymbolicLink(),true,name+": the junction is still in the worktree");assert.equal(readFileSync(join(shared,"keep.txt"),"utf8"),"keep\n");
      await withSourceControlExecutor(executor,()=>sourceControlGitAction(f.repo,{action:"worktree-remove",path:tree,force:true}));
      assert.equal(existsSync(tree),false,name+": the worktree is gone");outsideWhole(f);
    }
  }finally{await rm(f.root,{recursive:true,force:true,maxRetries:30,retryDelay:100})}
});

// A revert's temporary worktree is checked out with the repository's hooks, and a post-checkout hook may link node_modules in each new
// worktree as a setup does. Here git and the hook are real; only gh answers from the test.
test("a revert's temporary worktree, removed with git on this machine, leaves the folder a junction its checkout made points to",{timeout:300_000},async()=>{
  const f=await repositoryWithOutside("revert"),origin=join(f.root,"origin.git"),hooks=join(f.root,"hooks"),marker=join(f.root,"hook-linked"),slashes=path=>path.replace(/\\/g,"/");
  try{
    await git(f.root,["init","--bare","origin.git"]);await git(f.repo,["remote","add","origin",origin]);
    await git(f.repo,["checkout","-b","feature"]);await writeFile(join(f.repo,"feature.txt"),"feature\n");await git(f.repo,["add","feature.txt"]);await git(f.repo,["commit","-m","Feature"]);
    await git(f.repo,["checkout",f.main]);await git(f.repo,["merge","--no-ff","feature","-m","Merge feature"]);await git(f.repo,["push","origin",f.main]);
    const merge=(await git(f.repo,["rev-parse","HEAD"])).stdout.trim();
    await mkdir(hooks);await writeFile(join(hooks,"post-checkout"),`#!/bin/sh\nmkdir -p node_modules && "${slashes(process.execPath)}" -e "require('fs').symlinkSync(process.argv[1],'node_modules/shared','junction')" "${slashes(f.outside)}" && echo "$PWD" >> "${slashes(marker)}"\n`,{mode:0o755});
    await git(f.repo,["config","core.hooksPath",slashes(hooks)]);
    const local=createNativeSourceControlExecutor(),executor={...local,run:async(command,args,options)=>{
      if(command!=="gh")return local.run(command,args,options);
      if(args[0]==="pr"&&args[1]==="view")return {ok:true,code:0,stdout:JSON.stringify({number:7,title:"Feature",state:"MERGED",mergedAt:"2026-10-20T10:00:00Z",mergeCommit:{oid:merge},baseRefName:f.main}),stderr:""};
      if(args[0]==="pr"&&args[1]==="create")return {ok:true,code:0,stdout:"https://github.com/acme/widget/pull/8\n",stderr:""};
      return {ok:false,code:1,stdout:"",stderr:"unexpected gh "+args.join(" ")};
    }};
    const result=await withSourceControlExecutor(executor,()=>revertPullRequest(f.repo,7,{provider:"github"}));
    assert.equal(result.url,"https://github.com/acme/widget/pull/8");assert.match(readFileSync(marker,"utf8"),/\.trebell-revert-7-/,"the hook linked node_modules in the revert's worktree");
    assert.deepEqual(readdirSync(f.root).filter(name=>name.includes(".trebell-revert-")),[],"the revert's worktree is gone");outsideWhole(f);
  }finally{await rm(f.root,{recursive:true,force:true,maxRetries:30,retryDelay:100})}
});
