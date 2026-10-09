import type { Preferences } from './contracts';
export type Section='display'|'playback'|'privacy'|'genres';
export type Field={key:keyof Preferences;label:string;choices?:readonly (string|number)[]};
export const settings:Record<Exclude<Section,'genres'>,Field[]>={
    display:[{key:'theme',label:'Appearance',choices:['dark','light','system']},{key:'language',label:'Website language (app labels are English)',choices:['en','ur-Latn']},{key:'textSize',label:'Text size',choices:['standard','large']},{key:'contrast',label:'Contrast',choices:['standard','high']},{key:'cardSize',label:'Poster size',choices:['comfortable','compact']},{key:'reduceMotion',label:'Reduce motion'}],
    playback:[{key:'autoplay',label:'Play automatically'},{key:'autoNext',label:'Play the next episode'},{key:'dataSaver',label:'Data saver (disable autoplay)'},{key:'playbackSpeed',label:'Default speed',choices:[0.5,0.75,1,1.25,1.5,2]},{key:'volume',label:'Default volume',choices:[0,10,20,30,40,50,60,70,80,90,100]},{key:'startMuted',label:'Start muted'},{key:'subtitles',label:'Show captions'},{key:'subtitleSize',label:'Caption size',choices:['standard','large']},{key:'keyboardShortcuts',label:'Player keyboard shortcuts'}],
    privacy:[{key:'historyEnabled',label:'Save watch history'},{key:'rememberProgress',label:'Remember where I stopped'}]
};
export function preferenceForm(section:Section,value:Preferences):Record<string,string|string[]> {
    const result:Record<string,string|string[]>={section};
    if(section==='genres') { result.favoriteGenres=value.favoriteGenres; return result; }
    for(const field of settings[section]) { const current=value[field.key]; result[field.key]=typeof current==='boolean'?(current?'yes':'no'):String(current); }
    return result;
}
