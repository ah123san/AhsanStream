import { ArrowUpRight } from 'lucide-react';
export default function ReadingNav({items,ur=false}:{items:{id:string;label:string}[];ur?:boolean}) {
 return <aside className="reading-rail"><span className="eyebrow">{ur?'Is page par':'On this page'}</span><nav aria-label={ur?'Page ke sections':'Page sections'}>{items.map(item=><a key={item.id} href={'#'+item.id}>{item.label}<ArrowUpRight size={14} aria-hidden="true"/></a>)}</nav><a className="text-button" href="/support">{ur?'Support se rabta':'Contact support'}</a></aside>;
}
