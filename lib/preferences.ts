export const speeds=[0.5,0.75,1,1.25,1.5,2] as const;
export type Preferences={language:'en'|'ur-Latn';theme:'dark'|'light'|'system';textSize:'standard'|'large';contrast:'standard'|'high';reduceMotion:boolean;cardSize:'comfortable'|'compact';dataSaver:boolean;autoplay:boolean;autoNext:boolean;playbackSpeed:number;volume:number;startMuted:boolean;subtitles:boolean;subtitleSize:'standard'|'large';keyboardShortcuts:boolean;historyEnabled:boolean;rememberProgress:boolean;favoriteGenres:string[]};
export const defaults:Preferences={language:'en',theme:'dark',textSize:'standard',contrast:'standard',reduceMotion:false,cardSize:'comfortable',dataSaver:false,autoplay:false,autoNext:false,playbackSpeed:1,volume:80,startMuted:false,subtitles:false,subtitleSize:'standard',keyboardShortcuts:true,historyEnabled:true,rememberProgress:true,favoriteGenres:[]};
export const avatarColors=['emerald','blue','amber','violet','rose'] as const;
export const avatarStyles=['initials','film','star'] as const;
export function readPreferences(raw:string|null|undefined):Preferences {
 let input:Record<string,unknown>={};try{const parsed=JSON.parse(raw||'{}');if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))input=parsed;}catch{}
 const p={...defaults,favoriteGenres:[] as string[]};
 const choices={language:['en','ur-Latn'],theme:['dark','light','system'],textSize:['standard','large'],contrast:['standard','high'],cardSize:['comfortable','compact'],subtitleSize:['standard','large']} as const;
 for(const [key,values] of Object.entries(choices))if(values.includes(input[key] as never))Object.assign(p,{[key]:input[key]});
 for(const key of ['reduceMotion','dataSaver','autoplay','autoNext','startMuted','subtitles','keyboardShortcuts','historyEnabled','rememberProgress'] as const)if(typeof input[key]==='boolean')p[key]=input[key];
 if(speeds.includes(input.playbackSpeed as never))p.playbackSpeed=Number(input.playbackSpeed);
 if(typeof input.volume==='number'&&Number.isInteger(input.volume)&&input.volume>=0&&input.volume<=100)p.volume=input.volume;
 if(Array.isArray(input.favoriteGenres))p.favoriteGenres=[...new Set(input.favoriteGenres.filter((g):g is string=>typeof g==='string'&&g.length>0&&g.length<=40))].slice(0,8);
 return p;
}
