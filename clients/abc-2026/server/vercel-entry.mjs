import fs from 'node:fs';
import path from 'node:path';
import {get,head,issueSignedToken,presignUrl} from '@vercel/blob';
import {createGalleryHandler} from './private-gallery.mjs';
import {createUploadHandler} from './private-upload.mjs';

const root=process.cwd();
const albums=JSON.parse(fs.readFileSync(path.join(root,'private/registry.json'),'utf8'));
const pages=Object.fromEntries(Object.keys(albums).map(slug=>[slug,fs.readFileSync(path.join(root,'private/pages',slug+'.html'),'utf8')]));
let setup=null;try{setup=JSON.parse(fs.readFileSync(path.join(root,'private/setup.json'),'utf8'));}catch{}
const upload=createUploadHandler({key:setup?.key,albums,issueSignedToken,presignUrl,head,storeId:process.env.BLOB_STORE_ID});
const handle=createGalleryHandler({albums,pages,pathPrefix:'/abc',allowNamedEntry:true,readBlob:(pathname,options)=>get(pathname,{...options,access:'private',storeId:process.env.BLOB_STORE_ID}),signZip:async pathname=>{
  const validUntil=Date.now()+10*60*1000;
  const token=await issueSignedToken({pathname,operations:['get'],validUntil,storeId:process.env.BLOB_STORE_ID});
  const signed=await presignUrl(token,{pathname,operation:'get',validUntil,access:'private'});
  return signed.presignedUrl;
}});
export default {async fetch(request){try{if(new URL(request.url).searchParams.has('setup'))return await upload(request);return await handle(request);}catch(error){console.error('gallery_request_failed',{name:error.name,message:error.message?.slice(0,220)});return new Response('Não foi possível abrir esta memória. Tente novamente.',{status:502,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'private, no-store'}});}}};
