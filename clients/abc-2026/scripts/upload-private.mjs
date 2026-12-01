import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStoreIdFromDelegationToken} from '@vercel/blob';
import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const base=new URL(process.argv[2]);if(base.protocol!=='https:')throw Error('An HTTPS production URL is required');
const {key}=JSON.parse(await fs.readFile(path.join(root,'data/private-upload.json'),'utf8'));
const registry=JSON.parse(await fs.readFile(path.join(root,'data/private-registry.json'),'utf8'));
const endpoint=new URL('/api/index?setup=1',base);
const auth={Authorization:`Bearer ${key}`};
async function status(){const r=await fetch(endpoint,{headers:auth});if(!r.ok)throw Error(`Setup status: HTTP ${r.status}`);return (await r.json()).files;}
const initial=await status();
async function uploadArchive(kind,slug,album,attempt=0){
 const archive=album[kind];if(initial.some(f=>f.pathname===archive.pathname&&f.ready)){console.log(JSON.stringify({file:archive.pathname,alreadyUploaded:true}));return;}
 const source=kind==='gallery'?path.join('/private/tmp/abc-private-upload',archive.pathname):path.join(root,'public/albums',slug,archive.pathname);
 const signedResponse=await fetch(endpoint,{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({pathname:archive.pathname})});if(!signedResponse.ok)throw Error(`Upload authorization: HTTP ${signedResponse.status}`);
 const signed=await signedResponse.json(),url=new URL(signed.presignedUrl);const platformProxy=url.hostname==='vercel.com'&&url.pathname==='/api/blob/';if(url.protocol!=='https:'||!(platformProxy||url.hostname==='blob.vercel-storage.com'||url.hostname.endsWith('.blob.vercel-storage.com')))throw Error('Unexpected private storage host');
 if(platformProxy)process.env.VERCEL_BLOB_API_URL=url.origin+'/api/blob';
 const delegationToken=url.searchParams.get('vercel-blob-delegation'),signature=url.searchParams.get('vercel-blob-signature');if(!delegationToken||!signature)throw Error('Incomplete signed upload');
 const stat=await fs.stat(source);if(stat.size!==archive.size||signed.expectedBytes!==archive.size)throw Error('Archive size mismatch');
 console.log(JSON.stringify({file:archive.pathname,uploading:true,bytes:stat.size}));
 const configFile=path.join('/private/tmp','abc-private-'+archive.pathname+'.curl'),resultFile=path.join('/private/tmp','abc-private-'+archive.pathname+'.json');
 const config=[['url',signed.presignedUrl],['request','PUT'],['upload-file',source],['output',resultFile],['header','Content-Type: application/zip'],['header','x-content-type: application/zip'],['header','x-vercel-blob-access: private'],['header','x-add-random-suffix: 0'],['header','x-allow-overwrite: 0'],['header','x-api-version: 13'],['header','x-vercel-blob-store-id: '+parseStoreIdFromDelegationToken(delegationToken)],['header','Expect: 100-continue'],['write-out','%{http_code} %{size_upload} %{speed_upload}']].map(([k,v])=>k+' = '+JSON.stringify(v)).join('\n')+'\nmax-time = 540\nconnect-timeout = 20\nspeed-limit = 65536\nspeed-time = 25\nsilent\nshow-error\n';await fs.writeFile(configFile,config,{mode:0o600});
 try{
 const metrics=await new Promise((resolve,reject)=>{let out='',err='';const child=spawn('curl',['--config',configFile]);child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);child.on('error',reject);child.on('close',code=>code===0?resolve(out.trim()):reject(Error('Private transfer failed: '+err.slice(0,150))));});
 const [http,uploaded,speed]=metrics.split(' ');if(http!=='200'){if(http==='409'&&(await status()).some(f=>f.pathname===archive.pathname&&f.ready))return;throw Error(`Private upload failed: HTTP ${http}`);}const result=JSON.parse(await fs.readFile(resultFile,'utf8'));await fs.rm(configFile,{force:true});console.log(JSON.stringify({file:archive.pathname,transferredBytes:Number(uploaded),bytesPerSecond:Math.round(Number(speed))}));
 if(result.pathname!==archive.pathname)throw Error('Unexpected uploaded pathname');console.log(JSON.stringify({file:archive.pathname,uploaded:true,bytes:stat.size}));
 }catch(error){if((await status()).some(f=>f.pathname===archive.pathname&&f.ready))return;if(attempt>=1)throw error;console.log(JSON.stringify({file:archive.pathname,retrying:true}));return uploadArchive(kind,slug,album,attempt+1);}
}
for(const kind of ['gallery','originals']){const queue=Object.entries(registry),errors=[];let index=0;await Promise.all(Array.from({length:3},async()=>{while(index<queue.length){const [slug,album]=queue[index++];try{await uploadArchive(kind,slug,album);}catch(error){errors.push({file:album[kind].pathname,error:error.message});}}}));if(errors.length)throw Error(JSON.stringify(errors));}
const final=await status();if(!final.every(f=>f.ready))throw Error('Some archives are not ready');await fs.writeFile(path.join(root,'qa/private-upload-checks.json'),JSON.stringify({files:final,checkedAt:new Date().toISOString()},null,2));console.log(JSON.stringify({verifiedArchives:final.length,bytes:final.reduce((sum,f)=>sum+f.size,0)}));
