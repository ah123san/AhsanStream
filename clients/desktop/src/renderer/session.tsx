import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import type {Account,Preferences} from '../../../shared/contracts';
import {preferenceForm,type Section} from '../../../shared/settings';
import type {DesktopAccount} from '../bridge';
type Session={account:DesktopAccount|null;loading:boolean;error:string;refresh:()=>Promise<void>;activate:(code:string)=>Promise<void>;disconnect:()=>Promise<void>;save:(section:Section,value:Preferences)=>Promise<void>};
const Context=createContext<Session|null>(null);
export function SessionProvider({children}:{children:React.ReactNode}){const generation=useRef(0),[account,setAccount]=useState<DesktopAccount|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
    async function refresh(){const current=generation.current,value=await window.stream.account();if(current===generation.current)setAccount(value);}
    useEffect(()=>{let active=true;const current=generation.current;
        const stop=window.stream.onConnection(notice=>{
            if(!active)return;
            if(notice.status==='error'){setError(notice.message);return;}
            const incoming=++generation.current;setLoading(true);
            void window.stream.account().then(value=>{if(active&&incoming===generation.current){setAccount(value);setError('');}},error=>{if(active&&incoming===generation.current)setError(error.message);}).finally(()=>{if(active&&incoming===generation.current)setLoading(false);});
        });
        void window.stream.account().then(value=>{if(active&&current===generation.current)setAccount(value);},error=>{if(active&&current===generation.current)setError(error.message);}).finally(()=>{if(active&&current===generation.current)setLoading(false);});
        return()=>{active=false;stop();generation.current++;};
    },[]);
    async function activate(code:string){const current=++generation.current,value=await window.stream.activate(code.trim());if(current!==generation.current)return;setAccount(value);setError('');}
    async function disconnect(){const current=++generation.current;setAccount(null);setLoading(false);try{await window.stream.disconnect();if(current===generation.current)setError('');}catch{if(current===generation.current)setError('Disconnected locally. If offline, revoke this device on the website.');}}
    async function save(section:Section,value:Preferences){const current=generation.current,response=await window.stream.form<{preferences:Partial<Preferences>}>('preferences',preferenceForm(section,value));if(current===generation.current)setAccount(old=>old?{...old,preferences:{...old.preferences,...response.preferences}}:old);}
    return <Context.Provider value={{account,loading,error,refresh,activate,disconnect,save}}>{children}</Context.Provider>;
}
export function useSession(){const value=useContext(Context);if(!value)throw new Error('Missing account provider.');return value;}
