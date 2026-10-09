import {build} from 'esbuild';
for(const file of ['main','preload']) await build({entryPoints:['src/'+file+'.ts'],outfile:'build/'+file+'.cjs',bundle:true,platform:'node',format:'cjs',target:'node24',external:['electron']});
