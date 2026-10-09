import React,{createContext,useContext,useEffect,useState} from 'react';
import type {Account,Preferences} from '../../../shared/contracts';
import {preferenceForm,type Section} from '../../../shared/settings';
import type {DesktopAccount} from '../bridge';
type Session={account:DesktopAccount|null;loading:boolean;error:string;refresh:()=>Promise<void>;activate:(code:string)=>Promise<void>;disconnect:()=>Promise<void>;save:(section:Section,value:Preferences)=>Promise<void>};
const Context=createContext<Session|null>(null);
export function SessionProvider({children}:{children:React.ReactNode}){const [account,setAccount]=useState<DesktopAccount|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
    async function refresh(){setAccount(await window.stream.account());}
    useEffect(()=>{let active=true;void window.stream.account().then(value=>{if(active)setAccount(value);},error=>{if(active)setError(error.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
    async function activate(code:string){setAccount(await window.stream.activate(code.trim()));setError('');}
    async function disconnect(){setAccount(null);try{await window.stream.disconnect();setError('');}catch{setError('Disconnected locally. If offline, revoke this device on the website.');}}
    async function save(section:Section,value:Preferences){const response=await window.stream.form<{preferences:Partial<Preferences>}>('preferences',preferenceForm(section,value));setAccount(old=>old?{...old,preferences:{...old.preferences,...response.preferences}}:old);}
    return <Context.Provider value={{account,loading,error,refresh,activate,disconnect,save}}>{children}</Context.Provider>;
}
export function useSession(){const value=useContext(Context);if(!value)throw new Error('Missing account provider.');return value;}
