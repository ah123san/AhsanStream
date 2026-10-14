import React,{useEffect,useMemo,useRef,useState} from 'react';
import { AppState,Modal,ScrollView,Text,View } from 'react-native';
import { VideoView,useVideoPlayer } from 'expo-video';
import { titleRoute,type Playback } from '../../shared/contracts';
import { captionAt,parseCaptions,type Cue } from '../../shared/captions';
import { ProgressQueue } from '../../shared/progress';
import { useSession } from './session';
import { Body,Button,ErrorBox,Loading,useRequest } from './ui';
export function Player({id,episode,next}:{id:string;episode?:string;next:(id:string,episode:string)=>void}){const request=useRequest<Playback>(titleRoute('playback',id,episode?{episode}:{}));
    if(request.loading)return <Loading/>;if(request.error||!request.value)return <ErrorBox message={request.error||'Video unavailable.'} retry={request.reload}/>;
    return <VideoPlayer key={id+':'+episode} source={request.value} next={next}/>;
}
function VideoPlayer({source,next}:{source:Playback;next:(id:string,episode:string)=>void}){const {client,account}=useSession(),p=account!.preferences,prefs=useRef(p);prefs.current=p;
    const [fullscreen,setFullscreen]=useState(false),[position,setPosition]=useState(0),[cues,setCues]=useState<Cue[]>([]),[captions,setCaptions]=useState(p.subtitles),[message,setMessage]=useState(''),[status,setStatus]=useState('loading');
    const videoSource=useMemo(()=>({uri:client.mediaUrl(source.video),headers:client.mediaHeaders(source.video)}),[client,source.video]);
    const player=useVideoPlayer(videoSource,value=>{value.timeUpdateEventInterval=1;value.playbackRate=p.playbackSpeed;value.volume=p.volume/100;value.muted=p.startMuted;});
    const queue=useRef<ProgressQueue|null>(null);
    const resumed=useRef(false);
    useEffect(()=>{
        let active=true;
        const pending=new ProgressQueue(client.progressSink(),()=>prefs.current.historyEnabled&&prefs.current.rememberProgress,error=>{if(active)setMessage(error instanceof Error?error.message:'Progress could not save.');});queue.current=pending;
        const progress=(finished=false)=>({titleId:source.titleId,episodeId:source.episodeId,position:finished?player.duration:player.currentTime,duration:player.duration});
        const sample=(force=false,finished=false)=>pending.sample(progress(finished),force);
        const ready=(status:string)=>{setStatus(status);if(status==='readyToPlay'&&!resumed.current){resumed.current=true;if(prefs.current.rememberProgress&&source.position>0)player.currentTime=Math.min(source.position,Math.max(0,player.duration-1));if(prefs.current.autoplay&&!prefs.current.dataSaver)player.play();}};
        const update=player.addListener('timeUpdate',event=>{setPosition(event.currentTime);sample();});
        const state=player.addListener('statusChange',event=>{ready(event.status);if(event.error)setMessage(event.error.message);});
        const playing=player.addListener('playingChange',event=>{if(!event.isPlaying)sample(true);});
        const ended=player.addListener('playToEnd',()=>{sample(true,true);if(prefs.current.autoNext&&source.nextEpisodeId)next(source.titleId,source.nextEpisodeId);});
        const background=AppState.addEventListener('change',state=>{if(state!=='active'){sample(true);player.pause();}});
        ready(player.status);
        return()=>{active=false;try{void pending.finish(progress());}catch{}update.remove();state.remove();playing.remove();ended.remove();background.remove();};
    },[client,player,source.titleId,source.episodeId,source.position,source.nextEpisodeId]);
    useEffect(()=>{if(!p.historyEnabled||!p.rememberProgress)queue.current?.clear();},[p.historyEnabled,p.rememberProgress]);
    useEffect(()=>{setCues([]);if(!source.subtitle)return;const controller=new AbortController();void client.captions(source.subtitle,controller.signal).then(raw=>{if(!controller.signal.aborted)setCues(parseCaptions(raw));},error=>{if(!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Captions unavailable.');});return()=>controller.abort();},[client,source.subtitle]);
    const text=captions?captionAt(cues,position):'';
    const surface=<View style={{flex:fullscreen?1:undefined,backgroundColor:'#000'}}><VideoView player={player} nativeControls fullscreenOptions={{enable:false}} style={fullscreen?{flex:1}:{width:'100%',aspectRatio:16/9}}/>{text?<View pointerEvents="none" style={{position:'absolute',left:20,right:20,bottom:65,alignItems:'center'}}><View style={{backgroundColor:'#000d',padding:10}}><Caption text={text} large={p.subtitleSize==='large'}/></View></View>:null}<Button onPress={()=>setFullscreen(v=>!v)}>{fullscreen?'Exit fullscreen':'Fullscreen'}</Button></View>;
    return <ScrollView contentContainerStyle={{padding:16}}><Body heading>{source.title}</Body>{fullscreen?<Modal visible onRequestClose={()=>setFullscreen(false)} supportedOrientations={['portrait','landscape']} statusBarTranslucent><View style={{flex:1,backgroundColor:'#000'}}>{surface}</View></Modal>:surface}{status==='loading'?<Body>Buffering…</Body>:null}{message?<Body>{message}</Body>:null}<Button onPress={()=>{setCaptions(v=>!v);if(player.availableSubtitleTracks.length)player.subtitleTrack=captions?null:player.availableSubtitleTracks[0];}}>Captions: {captions?'On':'Off'}</Button><Button onPress={()=>player.currentTime=Math.max(0,player.currentTime-10)}>Back 10 seconds</Button><Button onPress={()=>player.currentTime=Math.min(player.duration,player.currentTime+10)}>Forward 10 seconds</Button>{source.nextEpisodeId?<Button onPress={()=>next(source.titleId,source.nextEpisodeId!)}>Next episode</Button>:null}</ScrollView>;
}
function Caption({text,large}:{text:string;large:boolean}){return <Text style={{color:'#fff',fontSize:large?24:18,lineHeight:large?32:25,textAlign:'center'}}>{text}</Text>;}
