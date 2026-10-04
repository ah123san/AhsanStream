// Cards and cinematic openings use an excerpt; the full story stays on the title page.
export function synopsis(text:string,limit=240) {
 const characters=Array.from(text);
 if(characters.length<=limit)return text;
 const excerpt=characters.slice(0,limit).join(''),wordEnd=excerpt.lastIndexOf(' ');
 return excerpt.slice(0,wordEnd>excerpt.length*.7?wordEnd:excerpt.length).trimEnd()+'…';
}
