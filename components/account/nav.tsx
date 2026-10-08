import { UserRound,Settings,History,Bookmark,LifeBuoy,CreditCard,MessageCircle,ArrowUpRight,MonitorSmartphone } from 'lucide-react';
import { translator } from '@/lib/i18n';
import type { Preferences } from '@/lib/preferences';
export type AccountSection='profile'|'settings'|'library'|'history'|'help'|'membership'|'support'|'devices';
export default function AccountNav({active,language}:{active:AccountSection;language?:Preferences['language']}) {
 const t=translator(language),ur=language==='ur-Latn';
 const links=[
  {key:'profile',href:'/profile',label:t('profile'),icon:UserRound},
  {key:'library',href:'/library',label:t('myList'),icon:Bookmark},
  {key:'history',href:'/profile/history',label:t('watchHistory'),icon:History},
  {key:'settings',href:'/settings',label:t('settings'),icon:Settings},
  {key:'devices',href:'/profile/devices',label:ur?'Connected apps':'Connected apps',icon:MonitorSmartphone},
  {key:'membership',href:'/membership',label:ur?'Membership aur payments':'Membership & payments',icon:CreditCard},
  {key:'help',href:'/help',label:t('help'),icon:LifeBuoy},
  {key:'support',href:'/support',label:ur?'Support se rabta':'Contact support',icon:MessageCircle}
 ];
 return <aside className="account-rail"><div className="rail-heading"><span className="eyebrow">{ur?'Aap ki jagah':'Your space'}</span><p>{ur?'Sab kuch, aik jagah.':'Everything, in one place.'}</p></div><nav className="account-nav" aria-label={ur?'Aap ka account':'Your account'}>{links.map(({key,href,label,icon:Icon})=><a key={key} href={href} className={active===key?'active':''} aria-current={active===key?'page':undefined}><Icon size={18} aria-hidden="true"/><span>{label}</span></a>)}</nav><a className="rail-discover" href="/">{t('backDiscover')}<ArrowUpRight size={16}/></a></aside>;
}
