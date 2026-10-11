import React,{useState} from 'react';
import { Linking, ScrollView } from 'react-native';
import { backend } from '../../shared/contracts';
import { useSession } from './session';
import { Body, Button, ErrorBox, Input } from './ui';
export function Connect(){const session=useSession(),[code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
    async function run(action:()=>Promise<void>){setBusy(true);setError('');try{await action();}catch(e){setError(e instanceof Error?e.message:'Connection failed.');}finally{setBusy(false);}}
    return <ScrollView contentContainerStyle={{padding:24,maxWidth:650,alignSelf:'center',width:'100%'}}><Body heading>Ahsan Stream</Body><Body>Connect the same account you use on the website.</Body><Body>Open account connection, sign in in your browser, and approve this device. Choose “Return to Ahsan Stream app” to finish.</Body><Button disabled={busy} onPress={()=>void run(session.begin)}>Open account connection</Button><Body heading>App did not open?</Body><Body>Keep this app open and paste the one-use code from the approval page. If ten minutes have passed, start a new connection.</Body><Input label="Connection code" value={code} onChange={setCode}/><Button disabled={busy||!code.trim()} onPress={()=>void run(()=>session.activate(code))}>{busy?'Connecting…':'Connect with code'}</Button>{error||session.error?<ErrorBox message={error||session.error}/>:null}<Button onPress={()=>void Linking.openURL(backend)}>Use website</Button></ScrollView>;
}
