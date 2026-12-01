import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sites=path.resolve(process.argv[2]||path.join(root,'../sites'));
for(const slug of await fs.readdir(sites)){
 const src=path.join(sites,slug);let album;try{album=JSON.parse(await fs.readFile(path.join(src,'album.json'),'utf8'));}catch{continue;}
 const dest=path.join(root,'public/albums',slug);await fs.mkdir(dest,{recursive:true});
 for(const name of ['album.json','fotos','originais',album.zip])await fs.cp(path.join(src,name),path.join(dest,name),{recursive:true});
 console.log(`Restaurado: ${album.name}, ${album.photos.length} fotos`);
}
