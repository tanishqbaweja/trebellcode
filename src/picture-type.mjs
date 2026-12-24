// What a picture is, by its first bytes. The ending of a file's name can say something else, as of a JPEG saved as .png, and a model
// refuses a message whose picture is not of the type it is sent under.

/** The media type of a picture's bytes, or null for one this does not know. The first 32 bytes are enough. */
export function pictureType(bytes){
  const text=(from,to)=>bytes.toString("latin1",from,to);
  if(bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return "image/png";
  if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return "image/jpeg";
  if(bytes.length>=12&&text(0,4)==="RIFF"&&text(8,12)==="WEBP")return "image/webp";
  if(/^GIF8[79]a/.test(text(0,6)))return "image/gif";
  // A bitmap's header leaves these four bytes empty, which tells it from a text that begins with BM.
  if(bytes.length>=26&&text(0,2)==="BM"&&bytes.readUInt32LE(6)===0)return "image/bmp";
  return null;
}
