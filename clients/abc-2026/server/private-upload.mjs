import {timingSafeEqual} from 'node:crypto';
export function createUploadHandler({key,albums,issueSignedToken,presignUrl,head,storeId}){
 const archives=Object.values(albums).flatMap(a=>[a.gallery,a.originals]);
 return async request=>{
  const supplied=request.headers.get('authorization')?.replace(/^Bearer /,'');
  if(!key||!supplied||Buffer.byteLength(supplied)!==Buffer.byteLength(key)||!timingSafeEqual(Buffer.from(supplied),Buffer.from(key)))return new Response('Indisponível',{status:404});
  if(request.method==='GET'){
   const results=[];for(const a of archives){try{const found=await head(a.pathname,{storeId});results.push({pathname:a.pathname,expected:a.size,size:found.size,ready:found.size===a.size});}catch{results.push({pathname:a.pathname,expected:a.size,ready:false});}}
   return Response.json({files:results},{headers:{'Cache-Control':'no-store'}});
  }
  if(request.method!=='POST')return new Response('Método indisponível',{status:405});
  let input;try{input=await request.json();}catch{return new Response('Dados inválidos',{status:400});}
  const file=archives.find(a=>a.pathname===input.pathname);if(!file)return new Response('Arquivo indisponível',{status:404});
  const validUntil=Date.now()+10*60*1000;
  const signed=await issueSignedToken({pathname:file.pathname,operations:['put'],maximumSizeInBytes:file.size,allowedContentTypes:['application/zip'],validUntil,storeId});
  const result=await presignUrl(signed,{operation:'put',pathname:file.pathname,access:'private',maximumSizeInBytes:file.size,allowedContentTypes:['application/zip'],addRandomSuffix:false,allowOverwrite:false,validUntil});
  return Response.json({presignedUrl:result.presignedUrl,expectedBytes:file.size},{headers:{'Cache-Control':'no-store'}});
 };
}
