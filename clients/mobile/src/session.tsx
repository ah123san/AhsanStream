import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { StreamClient, type Connection } from '../../shared/api';
import { backend, type Account, type Preferences } from '../../shared/contracts';
import { preferenceForm, type Section } from '../../shared/settings';
const storageKey='ahsan.viewer.connection.v1';
const storageOptions={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
type Session={client:StreamClient;account:Account|null;loading:boolean;error:string;begin:()=>Promise<void>;activate:(code:string)=>Promise<void>;disconnect:()=>Promise<void>;refresh:()=>Promise<void>;save:(section:Section,value:Preferences)=>Promise<void>};
const Context=createContext<Session|null>(null);
export function SessionProvider({children}:{children:React.ReactNode}) {
    const client=useMemo(()=>new StreamClient(backend),[]), generation=useRef(0), verifier=useRef('');
    const [account,setAccount]=useState<Account|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
    async function refresh() { const current=generation.current; const value=await client.get<Account>('account'); if(current===generation.current)setAccount(value); }
    useEffect(()=>{let alive=true;
        void (async()=>{try{const raw=await SecureStore.getItemAsync(storageKey,storageOptions);if(!alive||!raw)return;
            const connection=JSON.parse(raw) as Connection;if(connection.expiresAt<=Date.now()/1000){await SecureStore.deleteItemAsync(storageKey);return;}
            client.setConnection(connection);await refresh();
        }catch(e){if(alive)setError(e instanceof Error?e.message:'Could not restore account.');}finally{if(alive)setLoading(false);}})();
        return()=>{alive=false;generation.current++;client.setConnection(null);};
    },[client]);
    async function begin(){setError('');verifier.current=Array.from(Crypto.getRandomBytes(32),v=>v.toString(16).padStart(2,'0')).join('');
        const challenge=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,verifier.current);
        await Linking.openURL(client.connectionUrl(challenge));
    }
    async function activate(code:string){if(!verifier.current)throw new Error('Open the connection page from this app first.');
        const current=++generation.current,secret=verifier.current;verifier.current='';
        const connection=await client.activate(code.trim(),secret);if(current!==generation.current)return;
        await SecureStore.setItemAsync(storageKey,JSON.stringify(connection),storageOptions);client.setConnection(connection);await refresh();setError('');
    }
    async function disconnect(){const current=++generation.current;verifier.current='';
        const revoke=client.disconnect().then(()=>null,()=>new Error('Disconnected locally. If offline, revoke this device from the website.'));
        client.setConnection(null);setAccount(null);await SecureStore.deleteItemAsync(storageKey);
        const failure=await revoke;if(failure&&generation.current===current)setError(failure.message);
    }
    async function save(section:Section,value:Preferences){const current=generation.current;
        const response=await client.form<{preferences:Partial<Preferences>}>('preferences',preferenceForm(section,value));
        if(current===generation.current)setAccount(old=>old?{...old,preferences:{...old.preferences,...response.preferences}}:old);
    }
    return <Context.Provider value={{client,account,loading,error,begin,activate,disconnect,refresh,save}}>{children}</Context.Provider>;
}
export function useSession(){const value=useContext(Context);if(!value)throw new Error('Missing account provider.');return value;}
