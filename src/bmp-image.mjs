import { crc32, deflateSync } from "node:zlib";

// A BMP picture as a PNG, for a harness whose model views only PNG, JPEG, GIF and WebP pictures (Claude Code): the uncompressed BMPs
// Windows and most programs write, at 1, 4 or 8 bits a pixel with a palette, or at 16, 24 or 32 bits (BI_RGB, and BI_BITFIELDS with
// its colour masks), stored bottom-up or top-down. null for any other file (a compressed BMP, an OS/2 one, one cut short), and for one
// past 64 megapixels.
const BI_RGB=0,BI_BITFIELDS=3,BI_ALPHABITFIELDS=6,MAX_PIXELS=64*1024*1024;

function channel(mask){
  if(!mask)return null;
  let shift=0;while(!((mask>>>shift)&1))shift++;
  let bits=0;while(bits+shift<32&&((mask>>>(shift+bits))&1))bits++;
  const top=2**bits-1;
  return value=>Math.round((((value&mask)>>>shift)*255)/top);
}

export function bmpToPng(data){
  const bytes=Buffer.isBuffer(data)?data:Buffer.from(data||[]);
  if(bytes.length<54||bytes.toString("latin1",0,2)!=="BM")return null;
  const offset=bytes.readUInt32LE(10),headerSize=bytes.readUInt32LE(14);
  if(headerSize<40||14+headerSize>bytes.length)return null;
  const width=bytes.readInt32LE(18),rawHeight=bytes.readInt32LE(22),bits=bytes.readUInt16LE(28),compression=bytes.readUInt32LE(30);
  const height=Math.abs(rawHeight),topDown=rawHeight<0;
  if(width<=0||height===0||width*height>MAX_PIXELS)return null;
  const palette=bits<=8;
  if(![1,4,8,16,24,32].includes(bits))return null;
  if(!(compression===BI_RGB||((compression===BI_BITFIELDS||compression===BI_ALPHABITFIELDS)&&(bits===16||bits===32))))return null;
  const stride=Math.floor((bits*width+31)/32)*4;
  if(offset<14+headerSize||offset+stride*(height-1)+Math.ceil(bits*width/8)>bytes.length)return null;
  let colors=null,red,green,blue,alpha=null;
  if(palette){
    const count=bytes.readUInt32LE(46)||2**bits,at=14+headerSize;
    if(at+count*4>offset)return null;
    colors=Array.from({length:count},(_,index)=>[bytes[at+index*4+2],bytes[at+index*4+1],bytes[at+index*4]]);
  }else if(compression===BI_RGB){
    [red,green,blue]=bits===16?[0x7c00,0x03e0,0x001f]:[0xff0000,0x00ff00,0x0000ff];
  }else{
    // The masks follow a 40-byte header, or sit inside a larger one at the same place.
    if(66>offset)return null;
    [red,green,blue]=[bytes.readUInt32LE(54),bytes.readUInt32LE(58),bytes.readUInt32LE(62)];
    if((headerSize>=56||compression===BI_ALPHABITFIELDS)&&70<=offset)alpha=bytes.readUInt32LE(66)||null;
  }
  const r=palette?null:channel(red),g=palette?null:channel(green),b=palette?null:channel(blue),a=palette?null:channel(alpha);
  if(!palette&&!(r&&g&&b))return null;
  // Each PNG row is a filter byte (none) and the row's pixels as red, green, blue and alpha.
  const rowBytes=1+width*4,raw=Buffer.alloc(rowBytes*height);
  for(let y=0;y<height;y++){
    const source=offset+(topDown?y:height-1-y)*stride,target=y*rowBytes+1;
    for(let x=0;x<width;x++){
      let rgba;
      if(palette){
        const index=bits===8?bytes[source+x]:bits===4?(bytes[source+(x>>1)]>>((x&1)?0:4))&15:(bytes[source+(x>>3)]>>(7-(x&7)))&1;
        const color=colors[index]||[0,0,0];rgba=[color[0],color[1],color[2],255];
      }else{
        const value=bits===16?bytes.readUInt16LE(source+x*2):bits===24?bytes[source+x*3]|(bytes[source+x*3+1]<<8)|(bytes[source+x*3+2]<<16):bytes.readUInt32LE(source+x*4);
        rgba=[r(value),g(value),b(value),a?a(value):255];
      }
      raw.set(rgba,target+x*4);
    }
  }
  const chunk=(type,body)=>{
    const head=Buffer.alloc(8);head.writeUInt32BE(body.length,0);head.write(type,4,"latin1");
    const tail=Buffer.alloc(4);tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4),body])),0);
    return Buffer.concat([head,body,tail]);
  };
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk("IHDR",header),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}
