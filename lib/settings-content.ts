import type { Preferences } from './preferences';
export const settingsSections={
 display:[
  {key:'language',label:['Interface language','Website ki zubaan'],hint:['Choose English or Roman Urdu for viewer pages. Movie names and audio stay as uploaded.','Viewer pages English ya Roman Urdu mein dekhein. Movie ke naam aur audio nahi badlenge.'],options:[['en','English','English'],['ur-Latn','Roman Urdu','Roman Urdu']]},
  {key:'theme',label:['Appearance','Website ki look'],hint:['System follows your device’s light or dark setting.','System aap ke device ki light ya dark setting follow karega.'],options:[['dark','Dark','Dark'],['light','Light','Light'],['system','System','System']]},
  {key:'textSize',label:['Text size','Text ka size'],hint:['Larger text makes labels and descriptions easier to read.','Bara text labels aur descriptions parhna aasaan karta hai.'],options:[['standard','Standard','Standard'],['large','Large','Bara']]},
  {key:'contrast',label:['Contrast','Contrast'],hint:['High contrast makes text and controls more distinct.','High contrast mein text aur controls zyada saaf honge.'],options:[['standard','Standard','Standard'],['high','High contrast','High contrast']]},
  {key:'cardSize',label:['Collection layout','Collection ka layout'],hint:['Comfortable shows larger posters. Compact fits more titles on wide screens.','Comfortable mein posters bare hain. Compact mein bari screen par zyada titles nazar aate hain.'],options:[['comfortable','Comfortable','Comfortable'],['compact','Compact','Compact']]},
  {key:'reduceMotion',label:['Reduce motion','Motion kam karein'],hint:['Turn off decorative animations and hover zoom. Your device’s reduced-motion setting is always respected.','Animations aur hover zoom band karein. Device ki reduced-motion setting bhi follow hogi.']}
 ],
 playback:[
  {key:'autoplay',label:['Start video automatically','Video khud shuru ho'],hint:['Try playing when you open a video. Your browser may still require a tap.','Video kholne par play karne ki koshish hogi. Browser mein phir bhi tap zaroori ho sakta hai.']},
  {key:'autoNext',label:['Play the next episode','Agli episode khud chale'],hint:['At the end, show an eight-second countdown with a Cancel button.','Episode ke end par 8 seconds ka countdown aur Cancel button aayega.']},
  {key:'dataSaver',label:['Save data before playback','Play se pehle data bachayein'],hint:['Wait until you press Play before loading video. This does not change video quality.','Play dabane tak video load nahi hogi. Is se video ki quality nahi badlegi.']},
  {key:'playbackSpeed',label:['Default playback speed','Video ki default speed'],hint:['You can also change speed in the player.','Player mein bhi speed badal sakte hain.'],options:[['0.5','0.5×','0.5×'],['0.75','0.75×','0.75×'],['1','Normal · 1×','Normal · 1×'],['1.25','1.25×','1.25×'],['1.5','1.5×','1.5×'],['2','2×','2×']]},
  {key:'volume',label:['Default volume','Default awaaz'],hint:['Choose a value from 0 to 100. Volume control may be managed by your device.','0 se 100 tak awaaz chunein. Kuch devices par volume device se control hota hai.']},
  {key:'startMuted',label:['Start muted','Shuru mein awaaz band ho'],hint:['Open each video with its sound off.','Har video awaaz band hone ke saath khulegi.']},
  {key:'subtitles',label:['Show available subtitles','Available subtitles dikhaein'],hint:['Turn on the uploaded subtitle track when one exists.','Uploaded subtitles hon to khud on ho jayengi.']},
  {key:'subtitleSize',label:['Subtitle size','Subtitles ka size'],hint:['Applies to in-page captions. Fullscreen caption styling can depend on your device.','Page par captions ka size badlega. Fullscreen styling device ke mutabiq ho sakti hai.'],options:[['standard','Standard','Standard'],['large','Large','Bara']]},
  {key:'keyboardShortcuts',label:['Player keyboard shortcuts','Player ke keyboard shortcuts'],hint:['Use K or Space to play/pause, J/L to seek, M to mute, F for fullscreen and C for subtitles.','K ya Space se play/pause, J/L se aage peechhe, M se mute, F se fullscreen aur C se subtitles.']}
 ],
 privacy:[
  {key:'historyEnabled',label:['Save watch history','Watch history save karein'],hint:['Save playback progress to your account. Turning this off stops new saves; clear existing history separately below.','Progress account mein save hogi. Band karne se nayi history save nahi hogi; purani neeche se saaf karein.']},
  {key:'rememberProgress',label:['Offer to resume videos','Video continue karne ka option'],hint:['Show your saved position when you return to a video. Requires watch history to be enabled.','Video dobara kholne par saved position nazar aayegi. Watch history on honi chahiye.']}
 ]
} as const;
export type SettingDefinition={key:keyof Preferences;label:readonly [string,string];hint:readonly [string,string];options?:readonly (readonly [string,string,string])[]};
