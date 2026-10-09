export type Cue = { start:number; end:number; text:string };
function time(value:string):number {
    if (!/^(?:\d+:)?\d{2}:\d{2}\.\d{3}$/.test(value)) return NaN;
    const parts=value.split(':').map(Number); return parts.reduce((sum,part)=>sum*60+part,0);
}
export function parseCaptions(raw:string):Cue[] {
    if (raw.length>1024*1024) throw new Error('Caption file is too large.');
    const cues:Cue[]=[];
    for (const block of raw.replace(/\r/g,'').split(/\n{2,}/)) {
        const lines=block.split('\n'); if (/^(NOTE|STYLE|REGION)(\s|$)/.test(lines[0])) continue;
        const index=lines.findIndex(line=>line.includes(' --> ')); if(index<0) continue;
        const match=lines[index].match(/^(\S+)\s+-->\s+(\S+)/); if(!match) continue;
        const start=time(match[1]),end=time(match[2]); if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start) continue;
        const text=lines.slice(index+1).join('\n').replace(/<[^>]*>/g,'').replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[key as string]||''));
        if(text) cues.push({start,end,text}); if(cues.length>10000) throw new Error('Too many captions.');
    }
    return cues.sort((a,b)=>a.start-b.start);
}
export function captionAt(cues:Cue[],position:number):string { return cues.filter(cue=>cue.start<=position&&position<cue.end).map(cue=>cue.text).join('\n'); }
