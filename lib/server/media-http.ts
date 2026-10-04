type EntityTag={value:string;weak:boolean};
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const longWeekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Commas inside an opaque tag are content, not list separators. Backslashes
// are literal opaque-tag characters; this is not a JSON/string escape parser.
function entityTags(value:string):EntityTag[]|'*'|null{
 if(value.length>4096)return null;
 if(value.trim()==='*')return '*';
 const tags:EntityTag[]=[];let position=0,separators=0;
 while(position<value.length){
  while(value[position]===' '||value[position]==='\t')position++;
  if(position===value.length)break;
  if(value[position]===','){if(++separators>64)return null;position++;continue;}
  const weak=value.slice(position,position+2)==='W/';if(weak)position+=2;
  if(value[position++]!=='"')return null;
  const start=position;
  while(position<value.length&&value[position]!=='"'){
   const code=value.charCodeAt(position++);
   if(!(code===0x21||code>=0x23&&code<=0x7e||code>=0x80&&code<=0xff))return null;
  }
  if(position>=value.length||tags.length>=64)return null;
  tags.push({value:value.slice(start,position++),weak});
  while(value[position]===' '||value[position]==='\t')position++;
  if(position<value.length&&value[position]!==',')return null;
 }
 return tags;
}

// Accept the three HTTP-date formats, rather than Date.parse's numeric/local
// date extensions. Invalid dates are ignored. RFC 850's two-digit year uses
// the current century and the HTTP 50-year rule.
export function httpDateSeconds(value:string|null):number|null{
 if(!value||value.length>64)return null;
 const text=value.trim();let match:RegExpExecArray|null,weekday:string,day:number,month:number,year:number,hour:number,minute:number,second:number,obsoleteYear=false;
 if((match=/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (\d{2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT$/.exec(text))){
  weekday=match[1];day=Number(match[2]);month=months.indexOf(match[3]);year=Number(match[4]);hour=Number(match[5]);minute=Number(match[6]);second=Number(match[7]);
 }else if((match=/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), (\d{2})-(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-(\d{2}) (\d{2}):(\d{2}):(\d{2}) GMT$/.exec(text))){
  weekday=weekdays[longWeekdays.indexOf(match[1])];day=Number(match[2]);month=months.indexOf(match[3]);
  const currentYear=new Date().getUTCFullYear();year=Math.floor(currentYear/100)*100+Number(match[4]);obsoleteYear=true;
  hour=Number(match[5]);minute=Number(match[6]);second=Number(match[7]);
 }else if((match=/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) ( \d|\d{2}) (\d{2}):(\d{2}):(\d{2}) (\d{4})$/.exec(text))){
  weekday=match[1];month=months.indexOf(match[2]);day=Number(match[3]);hour=Number(match[4]);minute=Number(match[5]);second=Number(match[6]);year=Number(match[7]);
 }else return null;
 if(year<1601||day<1||day>31||hour>23||minute>59||second>59)return null;
 const date=new Date(0);date.setUTCFullYear(year,month,day);date.setUTCHours(hour,minute,second,0);
 if(obsoleteYear){const limit=new Date();limit.setUTCFullYear(limit.getUTCFullYear()+50);if(date.getTime()>limit.getTime()){year-=100;date.setUTCFullYear(year,month,day);}}
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month||date.getUTCDate()!==day||weekdays[date.getUTCDay()]!==weekday)return null;
 return date.getTime()/1000;
}

/** Called only after visibility, membership, pause and storage checks. GET and
 * HEAD evaluate validators before Range. A null result permits normal output. */
export function mediaPrecondition(headers:Headers,httpEtag:string,modifiedSeconds:number):304|400|412|null{
 const current=httpEtag.slice(1,-1),ifMatch=headers.get('if-match'),ifNoneMatch=headers.get('if-none-match');
 if(ifMatch!==null){
  const tags=entityTags(ifMatch);if(tags===null)return 400;
  if(tags!=='*'&&!tags.some(tag=>!tag.weak&&tag.value===current))return 412;
 }else{
  const unmodified=httpDateSeconds(headers.get('if-unmodified-since'));
  if(unmodified!==null&&modifiedSeconds>unmodified)return 412;
 }
 if(ifNoneMatch!==null){
  const tags=entityTags(ifNoneMatch);if(tags===null)return 400;
  if(tags==='*'||tags.some(tag=>tag.value===current))return 304;
 }else{
  const modified=httpDateSeconds(headers.get('if-modified-since'));
  if(modified!==null&&modifiedSeconds<=modified)return 304;
 }
 return null;
}

export function rangeVersionMatches(value:string|null,httpEtag:string){
 if(value===null)return true;
 // Upload dates alone cannot establish a strong date validator across repeated
 // writes in one second. Weak tags/dates conservatively send the complete file.
 return value.trim()===httpEtag;
}
