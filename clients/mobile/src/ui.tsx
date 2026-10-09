import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, useColorScheme } from 'react-native';
import { useSession } from './session';
export function useTheme(){const system=useColorScheme(),p=useSession().account?.preferences;
    const light=p?.theme==='light'||p?.theme==='system'&&system==='light';
    return {background:light?'#f5f7fb':'#080b14',surface:light?'#ffffff':'#151b2c',text:light?'#0b1220':'#ffffff',muted:light?'#475569':'#bdc9e0',accent:light?'#006b51':'#62f0bf',fontSize:p?.textSize==='large'?20:16,border:p?.contrast==='high'?(light?'#000000':'#ffffff'):(light?'#a6b4c8':'#3f4d67')};
}
export function Body({children,heading=false}:{children:React.ReactNode;heading?:boolean}){const t=useTheme();return <Text accessibilityRole={heading?'header':undefined} style={{color:t.text,fontSize:heading?t.fontSize*1.5:t.fontSize,lineHeight:heading?t.fontSize*1.9:t.fontSize*1.5,marginVertical:6,fontWeight:heading?'700':'400'}}>{children}</Text>;}
export function Button({children,onPress,disabled=false,selected=false}:{children:React.ReactNode;onPress:()=>void;disabled?:boolean;selected?:boolean}){const t=useTheme();return <Pressable accessibilityRole="button" accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} style={{minHeight:48,paddingHorizontal:16,paddingVertical:10,margin:4,borderWidth:1,borderColor:selected?t.accent:t.border,borderRadius:12,backgroundColor:t.surface,opacity:disabled?0.5:1}}><Text style={{color:selected?t.accent:t.text,fontSize:t.fontSize,fontWeight:'600'}}>{children}</Text></Pressable>;}
export function Input({label,value,onChange,secure=false}:{label:string;value:string;onChange:(value:string)=>void;secure?:boolean}){const t=useTheme();return <View><Body>{label}</Body><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} autoCapitalize="none" secureTextEntry={secure} style={{color:t.text,fontSize:t.fontSize,minHeight:48,borderWidth:1,borderColor:t.border,borderRadius:10,padding:12,marginVertical:6}}/></View>;}
export function Options({label,choices,value,onChange}:{label:string;choices:readonly(string|number)[];value:string|number;onChange:(v:string|number)=>void}){return <View><Body>{label}</Body><View style={{flexDirection:'row',flexWrap:'wrap'}}>{choices.map(choice=><Button key={String(choice)} selected={choice===value} onPress={()=>onChange(choice)}>{String(choice)}</Button>)}</View></View>;}
export function Loading(){const t=useTheme();return <View accessibilityLiveRegion="polite" style={{padding:24}}><ActivityIndicator color={t.accent}/><Body>Loading…</Body></View>;}
export function ErrorBox({message,retry}:{message:string;retry?:()=>void}){return <View accessibilityLiveRegion="polite"><Body>{message}</Body>{retry?<Button onPress={retry}>Try again</Button>:null}</View>;}
export function useRequest<T>(route:string){const {client,account}=useSession(),[value,setValue]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
    useEffect(()=>{let current=true;setLoading(true);setValue(null);setError('');
        void client.get<T>(route).then(result=>{if(current)setValue(result);},e=>{if(current)setError(e.message||'Could not load.');}).finally(()=>{if(current)setLoading(false);});
        return()=>{current=false;};
    },[client,account?.userId,route,revision]);
    return {value,error,loading,reload:()=>setRevision(v=>v+1)};
}
