import {useEffect,useState} from 'react';
import {useSession} from './session';
export function useRequest<T>(route:string){const {account}=useSession(),[value,setValue]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
    useEffect(()=>{let active=true;setLoading(true);setValue(null);setError('');void window.stream.get<T>(route).then(value=>{if(active)setValue(value);},error=>{if(active)setError(error.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[route,account?.userId,account?.deviceEpoch,revision]);
    return {value,error,loading,reload:()=>setRevision(value=>value+1)};
}
