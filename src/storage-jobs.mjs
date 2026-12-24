// The two slow actions of Storage (docs/ui-spec/09-settings.md SETTINGS-STORAGE-01): Clean up now and Give back empty space, each a job. Both write
// the thread database, so one waits for the other.
const TOGETHER="thread-database";

/** Starts what POST /api/storage-cleanup asks for with a job, or gives the job that already runs. */
export function startStorageJob(what,{jobs,cleanup,database}){
  if(what==="clean")return jobs.start({kind:"storage.clean",step:"Cleaning up",canCancel:true,together:TOGETHER,waiting:()=>"Waiting until the empty space is given back",run:({signal})=>cleanup.clean({signal})});
  if(what==="shrink")return jobs.start({kind:"storage.shrink",step:"Giving back empty space",canCancel:true,together:TOGETHER,waiting:()=>"Waiting until the cleaning is done",run:({percent,signal})=>database.shrink({percent,signal})});
  throw new Error("Storage takes clean or shrink.");
}
