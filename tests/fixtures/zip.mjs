// A small ZIP archive with its files stored as they are, for tests of what reads one.
import { crc32 } from "node:zlib";
export function zipOf(files){
  const local=[],directory=[];let at=0;
  for(const [name,text] of Object.entries(files)){
    const path=Buffer.from(name),data=Buffer.from(text),sum=crc32(data),head=Buffer.alloc(30),entry=Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50,0);head.writeUInt16LE(20,4);head.writeUInt32LE(sum,14);head.writeUInt32LE(data.length,18);head.writeUInt32LE(data.length,22);head.writeUInt16LE(path.length,26);
    entry.writeUInt32LE(0x02014b50,0);entry.writeUInt16LE(20,4);entry.writeUInt16LE(20,6);entry.writeUInt32LE(sum,16);entry.writeUInt32LE(data.length,20);entry.writeUInt32LE(data.length,24);entry.writeUInt16LE(path.length,28);entry.writeUInt32LE(at,42);
    local.push(head,path,data);directory.push(entry,path);at+=30+path.length+data.length;
  }
  const list=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(list.length,12);end.writeUInt32LE(at,16);
  return Buffer.concat([...local,list,end]);
}
