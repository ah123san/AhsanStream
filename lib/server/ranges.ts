export type ByteRange = {offset:number;length:number};

// A single interval is enough for native MP4 seeking and resumed downloads.
// Unsupported units and multipart ranges fall back to a complete response.
// Limit decimal input before BigInt so overflow cannot alter an interval.
export function byteRange(value:string|null,size:number):ByteRange|null|'invalid'{
 if(!value)return null;
 const text=value.trim();
 if(text.length>256)return 'invalid';
 const unit=/^([a-zA-Z][a-zA-Z0-9_-]*)=(.*)$/.exec(text);
 if(!unit)return 'invalid';
 if(unit[1].toLowerCase()!=='bytes'||unit[2].includes(','))return null;
 const match=/^(\d*)-(\d*)$/.exec(unit[2]);
 if(!match||(!match[1]&&!match[2])||!Number.isSafeInteger(size)||size<=0)return 'invalid';
 const length=BigInt(size);
 if(!match[1]){
  const suffix=BigInt(match[2]);if(suffix===BigInt(0))return 'invalid';
  const offset=suffix>=length?BigInt(0):length-suffix;
  return {offset:Number(offset),length:Number(length-offset)};
 }
 const start=BigInt(match[1]),requestedEnd=match[2]?BigInt(match[2]):length-BigInt(1);
 if(start>=length||requestedEnd<start)return 'invalid';
 const end=requestedEnd>=length?length-BigInt(1):requestedEnd;
 return {offset:Number(start),length:Number(end-start+BigInt(1))};
}
