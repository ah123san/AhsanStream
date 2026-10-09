import sintel from '../../../../public/images/sintel.jpg';
import bunny from '../../../../public/images/bunny.jpg';
import steel from '../../../../public/images/steel.jpg';
import {backend} from '../../../shared/contracts';
const posters:Record<string,string>={'/images/sintel.jpg':sintel,'/images/bunny.jpg':bunny,'/images/steel.jpg':steel};
export function poster(value:string):string|undefined{if(posters[value])return posters[value];try{const url=new URL(value,backend);if(url.protocol!=='https:'||url.username||url.password)return;
    if(url.origin===backend){if(!/^\/assets\/[A-Za-z0-9_.-]+$/.test(url.pathname))return;return 'ahsan://app/media/'+url.pathname.slice(8);}return url.href;
}catch{return;}}
