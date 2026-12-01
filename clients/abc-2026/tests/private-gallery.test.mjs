import test from 'node:test';
import assert from 'node:assert/strict';
import {createGalleryHandler,cookieName} from '../server/private-gallery.mjs';
const key='a'.repeat(43),other='b'.repeat(43),image=new Uint8Array([255,216,255,9,255,217]);
const archive={pathname:'album.zip',size:100,files:{'photo.jpg':{start:10,end:15,size:6}}};
const albums={'sample-a':{accessKey:key,manifest:{slug:'sample-a',photos:[]},gallery:archive,originals:archive},'sample-b':{accessKey:other,manifest:{slug:'sample-b',photos:[]},gallery:archive,originals:archive}};
const req=(slug,kind,extra='',cookie='')=>new Request(`https://photos.example/${slug}/?album=${slug}&kind=${kind}${extra}`,{headers:{cookie}});
let reads=0;
const readBlob=async(path,options)=>{reads++;assert.equal(path,'album.zip');assert.equal(options.headers.Range,'bytes=10-15');return {stream:new ReadableStream({start(c){c.enqueue(image);c.close();}}),headers:new Headers({'content-range':'bytes 10-15/100','content-length':'6'})};};
const handle=createGalleryHandler({albums,pages:{'sample-a':'<h1>Gallery</h1>'},readBlob,signZip:async path=>`https://private.example/${path}?temporary=signed`});
const cookie=`${cookieName('sample-a')}=${key}`;
test('individual access link opens immediately and stays reusable without a previous session',async()=>{
 const r=await handle(req('sample-a','page','&chave='+key));assert.equal(r.status,200);assert.equal(await r.text(),'<h1>Gallery</h1>');assert.equal(r.headers.get('location'),null);const c=r.headers.get('set-cookie');for(const part of ['Path=/sample-a/','HttpOnly','Secure','SameSite=Lax'])assert.ok(c.includes(part));
});
test('delivery domain prefix opens the album directly with a scoped cookie',async()=>{
 const h=createGalleryHandler({albums,pages:{},readBlob,signZip:async()=>'',pathPrefix:'/abc'});
 const r=await h(req('sample-a','page','&chave='+key));assert.equal(r.status,200);assert.equal(r.headers.get('location'),null);assert.ok(r.headers.get('set-cookie').includes('Path=/abc/sample-a/'));
});
test('missing key, wrong key and another album cookie cannot read photos or manifests',async()=>{
 for(const r of [req('sample-a','album'),req('sample-a','page','&chave='+other),req('sample-b','album','',cookie),req('sample-a','page','&chave='+encodeURIComponent('é'.repeat(43)))])assert.equal((await handle(r)).status,401);
 assert.equal(reads,0);
});
test('valid cookie reads only its own manifest and streams the exact JPEG byte range',async()=>{
 const m=await handle(req('sample-a','album','',cookie));assert.equal((await m.json()).slug,'sample-a');const r=await handle(req('sample-a','gallery','&file=photo.jpg',cookie));assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');assert.deepEqual(new Uint8Array(await r.arrayBuffer()),image);
});
test('unknown files, traversal and inherited keys are refused before storage',async()=>{
 const before=reads;for(const file of ['missing.jpg','../photo.jpg','__proto__','x\\photo.jpg'])assert.equal((await handle(req('sample-a','gallery','&file='+encodeURIComponent(file),cookie))).status,404);assert.equal((await handle(req('constructor','album'))).status,404);assert.equal(reads,before);
});
test('whole ZIP download uses a short-lived URL after authorization',async()=>{
 const r=await handle(req('sample-a','zip','',cookie));assert.equal(r.status,302);assert.equal(r.headers.get('location'),'https://private.example/album.zip?temporary=signed');
});
test('storage that ignores a range fails rather than returning a full ZIP as a photo',async()=>{
 let cancelled=false;const h=createGalleryHandler({albums,pages:{},signZip:()=>{},readBlob:async()=>({stream:new ReadableStream({cancel(){cancelled=true;}}),headers:new Headers({'content-length':'100'})})});const r=await h(req('sample-a','gallery','&file=photo.jpg',cookie));assert.equal(r.status,502);assert.equal(cancelled,true);
});

test('named entry opens its own album without a key or any existing cookie',async()=>{
 const pages={'sample-a':'<h1>Album A</h1>','sample-b':'<h1>Album B</h1>'};const h=createGalleryHandler({albums,pages,readBlob,signZip:async()=>'',pathPrefix:'/abc',allowNamedEntry:true});
 for(const slug of Object.keys(pages)){const r=await h(req(slug,'page'));assert.equal(r.status,200);assert.equal(await r.text(),pages[slug]);assert.equal(r.headers.get('location'),null);assert.ok(r.headers.get('set-cookie').includes('Path=/abc/'+slug+'/'));assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow, noarchive');}
 assert.equal((await h(req('unknown-child','page'))).status,404);
 assert.equal((await h(req('sample-b','album','',cookie))).status,401);
});
test('previous long links redirect to the corresponding clean individual URL',async()=>{
 const h=createGalleryHandler({albums,pages:{},readBlob,signZip:async()=>'',pathPrefix:'/abc',allowNamedEntry:true});const r=await h(req('sample-a','page','&chave='+key));assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/abc/sample-a/');
});
