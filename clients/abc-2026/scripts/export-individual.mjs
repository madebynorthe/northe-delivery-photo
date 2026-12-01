import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=process.argv[2];if(!out)throw Error('Output directory required');
const inventory=JSON.parse(await fs.readFile(path.join(root,'data/drive-inventory.json'),'utf8'));
for(const child of inventory){
 const slug=child.name.toLowerCase(),dest=path.join(out,slug);
 const run=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build',`--base=/${slug}/`,'--outDir',dest,'--emptyOutDir'],{cwd:root,env:{...process.env,VITE_ALBUM_SLUG:slug},encoding:'utf8'});
 if(run.status!==0)throw Error(run.stderr||run.stdout);
 await fs.cp(path.join(root,'public/assets'),path.join(dest,'assets'),{recursive:true});
 await fs.cp(path.join(root,'public/albums',slug),dest,{recursive:true});
 const html=await fs.readFile(path.join(dest,'index.html'),'utf8');
 await fs.writeFile(path.join(dest,'index.html'),html.replace('<title>Formatura do ABC · made by Norte</title>',`<title>${child.name} · Formatura do ABC | made by Norte</title>`));
 const album=JSON.parse(await fs.readFile(path.join(dest,'album.json'),'utf8'));
 if(album.slug!==slug||album.photos.length!==child.files.length)throw Error(`Wrong album export: ${slug}`);
 console.log(JSON.stringify({site:slug,photos:album.photos.length,path:dest}));
}
