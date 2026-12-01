import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dest=path.resolve(process.argv[2]||path.join(os.tmpdir(),'abc-vercel-deploy'));
const registry=JSON.parse(await fs.readFile(path.join(root,'data/private-registry.json'),'utf8'));
let keys={};try{keys=JSON.parse(await fs.readFile(path.join(root,'data/private-keys.json'),'utf8'));}catch{}
await fs.mkdir(path.join(dest,'public'),{recursive:true});await fs.mkdir(path.join(dest,'private/pages'),{recursive:true});await fs.mkdir(path.join(dest,'server'),{recursive:true});await fs.mkdir(path.join(dest,'api'),{recursive:true});await fs.mkdir(path.join(dest,'scripts'),{recursive:true});
const prefix='/abc';
const rewrites=[];
for(const [slug,album] of Object.entries(registry)){
  keys[slug]||=randomBytes(32).toString('base64url');album.accessKey=keys[slug];
  const pageDest=path.join(dest,'public','abc',slug);
  const built=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build',`--base=${prefix}/${slug}/`,'--outDir',pageDest,'--emptyOutDir'],{cwd:root,env:{...process.env,VITE_ALBUM_SLUG:slug},encoding:'utf8'});
  if(built.status!==0)throw Error(built.stderr||built.stdout);
  await fs.cp(path.join(root,'public/assets'),path.join(pageDest,'assets'),{recursive:true});
  const html=await fs.readFile(path.join(pageDest,'index.html'),'utf8');await fs.writeFile(path.join(dest,'private/pages',slug+'.html'),html);await fs.rm(path.join(pageDest,'index.html'));
  for(const source of [`${prefix}/${slug}`,`${prefix}/${slug}/`])rewrites.push({source,destination:`/api/index?album=${slug}&kind=page`});
  rewrites.push({source:`${prefix}/${slug}/album.json`,destination:`/api/index?album=${slug}&kind=album`},{source:`${prefix}/${slug}/fotos/:file`,destination:`/api/index?album=${slug}&kind=gallery&file=:file`},{source:`${prefix}/${slug}/originais/:file`,destination:`/api/index?album=${slug}&kind=original&file=:file`},{source:`${prefix}/${slug}/${album.manifest.zip}`,destination:`/api/index?album=${slug}&kind=zip`});
}
await fs.writeFile(path.join(root,'data/private-keys.json'),JSON.stringify(keys,null,2),{mode:0o600});await fs.writeFile(path.join(dest,'private/registry.json'),JSON.stringify(registry),{mode:0o600});
await fs.writeFile(path.join(dest,'private/access-links.json'),JSON.stringify(Object.fromEntries(Object.keys(registry).map(slug=>[slug,`${prefix}/${slug}/?chave=${keys[slug]}`])),null,2),{mode:0o600});
await fs.copyFile(path.join(root,'server/private-gallery.mjs'),path.join(dest,'server/private-gallery.mjs'));await fs.copyFile(path.join(root,'server/private-upload.mjs'),path.join(dest,'server/private-upload.mjs'));await fs.copyFile(path.join(root,'server/vercel-entry.mjs'),path.join(dest,'api/index.mjs'));
// Entry lives in api/, so its shared module remains a sibling directory.
let entry=await fs.readFile(path.join(dest,'api/index.mjs'),'utf8');entry=entry.replace("from './private-gallery.mjs'","from '../server/private-gallery.mjs'").replace("from './private-upload.mjs'","from '../server/private-upload.mjs'");await fs.writeFile(path.join(dest,'api/index.mjs'),entry);
if(process.argv.includes('--locked'))await fs.rm(path.join(dest,'private/setup.json'),{force:true});
else{let setup;try{setup=JSON.parse(await fs.readFile(path.join(root,'data/private-upload.json'),'utf8'));}catch{setup={key:randomBytes(32).toString('base64url')};await fs.writeFile(path.join(root,'data/private-upload.json'),JSON.stringify(setup),{mode:0o600});}await fs.writeFile(path.join(dest,'private/setup.json'),JSON.stringify(setup),{mode:0o600});}
await fs.writeFile(path.join(dest,'package.json'),JSON.stringify({name:'northe-abc-2026',version:'1.0.0',private:true,type:'module',engines:{node:'22.x'},dependencies:{'@vercel/blob':'2.9.0'}} ,null,2));
await fs.writeFile(path.join(dest,'scripts/verify-build.mjs'),"import fs from 'node:fs';if(!fs.existsSync('private/registry.json')||!fs.existsSync('public/index.html'))throw Error('Incomplete gallery package');\n");
await fs.writeFile(path.join(dest,'vercel.json'),JSON.stringify({version:2,framework:null,buildCommand:'node scripts/verify-build.mjs',installCommand:'npm ci --omit=dev',outputDirectory:'public',regions:['gru1'],functions:{'api/index.mjs':{includeFiles:'private/**',maxDuration:300}},rewrites,headers:[{source:'/(.*)',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow, noarchive'},{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Content-Type-Options',value:'nosniff'}]}]},null,2));
await fs.writeFile(path.join(dest,'public/index.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Formatura do ABC · Northe</title><meta name="robots" content="noindex,nofollow"><style>body{margin:0;background:#063db6;color:#fff9ed;font:20px/1.5 system-ui;display:grid;place-items:center;min-height:100vh;text-align:center}main{padding:30px;max-width:470px}h1{color:#ffcd37;line-height:1.1}strong{letter-spacing:-1px}</style><main><h1>Toda conquista tem uma história.</h1><p>Abra o link individual que você recebeu para reviver a formatura.</p><strong>made by Northe</strong></main></html>');
const lock=spawnSync('npm',['install','--package-lock-only','--offline','--ignore-scripts','--cache','/private/tmp/abc-publish-npm-cache','--no-audit','--no-fund'],{cwd:dest,encoding:'utf8'});if(lock.status!==0)throw Error(lock.stderr||lock.stdout);
console.log(JSON.stringify({prepared:dest,albums:Object.keys(registry).length,privateStorage:true}));
