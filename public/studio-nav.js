// Navigation enhancement only. Native <details> and every link work without JS.
(() => {
 const shell=document.getElementById('staff-navigation');if(!shell)return;
 const compact=window.matchMedia('(max-width: 62rem)');
 const adapt=()=>{shell.open=!compact.matches;};adapt();
 compact.addEventListener('change',adapt);
 const links=Array.from(shell.querySelectorAll('nav a[href]')).filter(link=>link.getAttribute('href').startsWith('/admin'));
 const path=window.location.pathname;
 const aliases={'/admin/operations':['/admin/backups','/admin/recovery','/admin/recovery-check','/admin/checks'],'/admin/media':['/admin/media-backup']};
 const current=links.filter(link=>{const href=link.getAttribute('href');return href!=='/admin'&&(path===href||path.startsWith(href+'/')||(aliases[href]||[]).some(prefix=>path===prefix||path.startsWith(prefix+'/')));}).sort((a,b)=>b.getAttribute('href').length-a.getAttribute('href').length)[0]||links.find(link=>link.getAttribute('href')==='/admin');
 if(current){current.classList.add('active');current.setAttribute('aria-current','page');}
})();
