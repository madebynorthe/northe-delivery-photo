import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base=process.argv[2]||'https://entregas.madebynorthe.com.br',prefix='/abc';
const registry=JSON.parse(await fs.readFile('data/private-registry.json','utf8')),keys=JSON.parse(await fs.readFile('data/private-keys.json','utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
async function get(url,options={}){for(let n=0;;n++){try{return await fetch(url,{...options,signal:AbortSignal.timeout(40000)});}catch(e){if(n)throw Error('Request timed out');}}}
const report={base,albums:[],images:0,originals:0,archives:0,failures:[]};
for(const [slug,album] of Object.entries(registry)){
 const root=base+prefix+'/'+slug+'/',auth=await get(root+'?chave='+encodeURIComponent(keys[slug]),{redirect:'manual'});assert.equal(auth.status,303,slug+' entry');assert.equal(auth.headers.get('location'),prefix+'/'+slug+'/');const cookie=auth.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie);assert.ok(auth.headers.get('set-cookie').includes('Path='+prefix+'/'+slug+'/'));
 const headers={cookie},page=await get(root,{headers});assert.equal(page.status,200,slug+' page');const html=await page.text();const assets=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(x=>x[1]);for(const asset of assets)assert.equal((await get(new URL(asset,root))).status,200,slug+' asset');
 const manifest=await get(root+'album.json',{headers});assert.equal(manifest.status,200,slug+' manifest');const data=await manifest.json();assert.equal(data.slug,slug);assert.equal(data.photos.length,album.manifest.photos.length);
 const queue=Object.keys(album.gallery.files);let index=0;
 await Promise.all(Array.from({length:4},async()=>{while(index<queue.length){const file=queue[index++];let last;for(let attempt=0;attempt<2;attempt++){try{const res=await get(root+'fotos/'+file,{headers});assert.equal(res.status,200);assert.ok(res.headers.get('content-type').includes('image/jpeg'));const bytes=Buffer.from(await res.arrayBuffer()),local=await fs.readFile('public/albums/'+slug+'/fotos/'+file);assert.equal(hash(bytes),hash(local));report.images++;last=null;break;}catch(error){last=error.message;}}if(last)report.failures.push({slug,file,error:last});}}));
 const [file,entry]=Object.entries(album.originals.files).sort((a,b)=>b[1].size-a[1].size)[0];const original=await get(root+'originais/'+file,{headers});assert.equal(original.status,200,slug+' original');const bytes=Buffer.from(await original.arrayBuffer()),source=await fs.readFile('public/albums/'+slug+'/originais/'+file);assert.equal(bytes.length,entry.size);assert.equal(hash(bytes),hash(source));report.originals++;
 const zip=await get(root+album.manifest.zip,{headers,redirect:'manual'});assert.equal(zip.status,302,slug+' zip');const signed=new URL(zip.headers.get('location'));assert.equal(signed.protocol,'https:');const download=await get(signed,{headers:{Range:'bytes=0-3'}});assert.ok([200,206].includes(download.status),slug+' signed download');const reader=download.body.getReader(),first=await reader.read();assert.equal(Buffer.from(first.value).subarray(0,2).toString(),'PK');await reader.cancel();report.archives++;
 assert.equal((await get(root+'album.json')).status,401);const other=Object.keys(registry).find(x=>x!==slug);assert.equal((await get(base+prefix+'/'+other+'/album.json',{headers})).status,401);
 report.albums.push({slug,photos:data.photos.length,originalBytes:entry.size,passed:true});console.log(JSON.stringify({slug,photos:data.photos.length,verified:true}));
}
for(const file of ['/private/registry.json','/private/setup.json','/api/index?setup=1'])assert.equal((await get(base=== 'https://entregas.madebynorthe.com.br'?'https://project-jq9vf.vercel.app'+file:base+file)).status,404);
assert.equal(report.failures.length,0,JSON.stringify(report.failures));await fs.writeFile('qa/live-private-final.json',JSON.stringify(report,null,2));console.log(JSON.stringify({images:report.images,originals:report.originals,archives:report.archives,passed:true}));
