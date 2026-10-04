import AccountNav, { type AccountSection } from './nav';
import type { Preferences } from '@/lib/preferences';
export default function AccountWorkspace({ active, language, showNavigation=true, children }: { active:AccountSection; language?:Preferences['language']; showNavigation?:boolean; children:React.ReactNode }) {
 return <div className={`account-workspace${showNavigation?'':' without-rail'}`}>{showNavigation&&<AccountNav active={active} language={language}/>}<div className="account-content">{children}</div></div>;
}
