import React,{useState} from 'react';
import { View,ScrollView } from 'react-native';
import { SafeAreaProvider,SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider,useSession } from './src/session';
import { Body,Button,Loading,useTheme } from './src/ui';
import { Connect } from './src/Connect';
import { Collection,WatchHistory } from './src/Collections';
import { Detail } from './src/Detail';
import { Profile,Settings } from './src/Account';
import { Player } from './src/Player';
type Route={page:'catalog'|'library'|'history'|'profile'|'settings'|'detail'|'player';id?:string;episode?:string};
function Viewer(){const {account,loading}=useSession(),t=useTheme(),[route,setRoute]=useState<Route>({page:'catalog'});
    const play=(id:string,episode?:string)=>setRoute({page:'player',id,episode}),detail=(id:string)=>setRoute({page:'detail',id});
    return <SafeAreaView style={{flex:1,backgroundColor:t.background}}><StatusBar style={t.background==='#f5f7fb'?'dark':'light'}/>{loading?<Loading/>:!account?<Connect/>:<><View style={{paddingHorizontal:16}}><Body heading>Ahsan Stream</Body></View><ScrollView horizontal style={{maxHeight:65}} contentContainerStyle={{alignItems:'center'}}>{(['catalog','library','history','profile','settings'] as const).map(page=><Button key={page} selected={route.page===page} onPress={()=>setRoute({page})}>{({catalog:'Discover',library:'My list',history:'History',profile:'Profile',settings:'Settings'})[page]}</Button>)}</ScrollView><View style={{flex:1}}>{route.page==='catalog'||route.page==='library'?<Collection key={route.page} kind={route.page} open={detail}/>:route.page==='history'?<WatchHistory open={play}/>:route.page==='profile'?<Profile/>:route.page==='settings'?<Settings/>:route.page==='detail'?<Detail key={route.id} id={route.id!} play={play}/>:<Player key={route.id+':'+route.episode} id={route.id!} episode={route.episode} next={play}/>}</View></>}</SafeAreaView>;
}
export default function App(){return <SafeAreaProvider><SessionProvider><Viewer/></SessionProvider></SafeAreaProvider>;}
