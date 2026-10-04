import { viewingConfigurationSummary } from '@/lib/server/billing-config';
import { Play,Film as FilmIcon,Tv,ExternalLink,ArrowUpRight,ArrowRight } from 'lucide-react';
import type { Film } from '@/lib/catalog';
import type { Preferences } from '@/lib/preferences';
import { translator } from '@/lib/i18n';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { getPreferences } from '@/lib/server/account';
import Brand from './brand';
export function Card({film,wide=false,language='en'}:{film:Film;wide?:boolean;language?:Preferences['language']}) {
 const t=translator(language);
 return <a href={`/title/${film.id}`} className={'film-card '+(wide?'wide-card':'')}>
  <div className="card-art">
   <img src={film.image} alt="" loading="lazy" decoding="async" width={600} height={825}/>
   <span className="card-type">{film.type==='series'?<Tv size={13}/>:<FilmIcon size={13}/>} {film.sample?t('samples'):t(film.type==='series'?'series':'movies')}</span>
   <span className="card-play" aria-hidden="true"><Play fill="currentColor" size={21}/></span>
   {film.ageRating&&film.ageRating!=='unrated'&&<span className="card-rating">{film.ageRating}</span>}
  </div>
  <div className="card-info"><div className="card-title-row"><h3>{film.title}</h3><ArrowUpRight size={18} aria-hidden="true"/></div><div className="card-meta"><span>{film.year}</span><span aria-hidden="true">·</span><span>{film.duration}</span></div><span className="genre-label">{film.genres[0]}</span></div>
 </a>;
}
export async function Footer() {
 const language=(await getPreferences(await getChatGPTUser())).language,t=translator(language),ur=language==='ur-Latn';
 return <footer className="site-footer"><div className="footer-top"><div className="footer-intro"><Brand className="footer-brand"/><p>{viewingConfigurationSummary()==='paid'?(ur?'Movies, series aur aap ki pasandeeda kahaniyaan.':'Movies, series and your favourite stories.'):t('readableFree')}</p><a className="footer-discover" href="/">{t('browseAll')}<ArrowRight size={17}/></a></div><nav className="footer-links" aria-label="Footer"><div><span>{ur?'Aap ki jagah':'Your space'}</span><a href="/profile">{t('profile')}</a><a href="/library">{t('myList')}</a><a href="/settings">{t('settings')}</a></div><div><span>{ur?'Madad aur maloomat':'Help & information'}</span><a href="/help">{t('help')}</a><a href="/support">{ur?'Support se rabta':'Contact support'}</a><a href="/privacy">Privacy</a><a href="/terms">{ur?'Website ka istemaal':'Using the website'}</a></div></nav></div><div className="footer-bottom"><span>Ahsan Stream</span><p>{t('samples')}: Blender Foundation · {t('about')} &amp; licenses: {t('moreInfo')}.</p><a href="#main-content">{ur?'Upar jaayein':'Back to top'} <ArrowUpRight size={14}/></a></div></footer>;
}
export function Credits({film,language='en'}:{film:Film;language?:Preferences['language']}){const ur=language==='ur-Latn';return <div className="credits"><span>{ur?'Film ke credits':'Film credits'}</span><p>{film.creator}{film.license?` · ${film.license}`:''}</p>{film.source&&<a href={film.source} target="_blank" rel="noreferrer">{ur?'Asal project aur credits':'Original project & credits'} <ExternalLink size={14}/></a>}{film.sample&&<><br/><a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">Creative Commons Attribution 3.0</a><p className="credits-small">{ur?'Films aur stills © Blender Foundation. Linked Creative Commons license ke mutabiq.':'Films and stills © Blender Foundation, under the linked Creative Commons license. Stills are cropped for display.'}</p></>}</div>}
