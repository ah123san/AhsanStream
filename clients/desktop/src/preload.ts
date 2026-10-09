import {contextBridge,ipcRenderer} from 'electron';
import type {Bridge} from './bridge';
const bridge:Bridge={account:()=>ipcRenderer.invoke('stream','account'),begin:()=>ipcRenderer.invoke('stream','begin'),activate:code=>ipcRenderer.invoke('stream','activate',code),disconnect:()=>ipcRenderer.invoke('stream','disconnect'),get:route=>ipcRenderer.invoke('stream','get',route),form:(route,value)=>ipcRenderer.invoke('stream','form',route,value),progress:(userId,epoch,value)=>ipcRenderer.invoke('stream','progress',userId,epoch,value),media:url=>ipcRenderer.invoke('stream','media',url),captions:url=>ipcRenderer.invoke('stream','captions',url),website:section=>ipcRenderer.invoke('stream','website',section)};
contextBridge.exposeInMainWorld('stream',bridge);
