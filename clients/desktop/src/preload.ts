import {contextBridge,ipcRenderer} from 'electron';
import type {Bridge,ConnectionNotice} from './bridge';
const bridge:Bridge={account:()=>ipcRenderer.invoke('stream','account'),begin:()=>ipcRenderer.invoke('stream','begin'),activate:code=>ipcRenderer.invoke('stream','activate',code),disconnect:()=>ipcRenderer.invoke('stream','disconnect'),get:route=>ipcRenderer.invoke('stream','get',route),form:(route,value)=>ipcRenderer.invoke('stream','form',route,value),progress:(userId,epoch,value)=>ipcRenderer.invoke('stream','progress',userId,epoch,value),media:url=>ipcRenderer.invoke('stream','media',url),captions:url=>ipcRenderer.invoke('stream','captions',url),website:section=>ipcRenderer.invoke('stream','website',section),onConnection:listener=>{
    const receive=(_event:Electron.IpcRendererEvent,notice:ConnectionNotice)=>{if(notice?.status==='connected')listener({status:'connected'});else if(notice?.status==='error'&&typeof notice.message==='string')listener({status:'error',message:notice.message.slice(0,300)});};
    ipcRenderer.on('stream-connection',receive);return()=>{ipcRenderer.removeListener('stream-connection',receive);};
}};
contextBridge.exposeInMainWorld('stream',bridge);
