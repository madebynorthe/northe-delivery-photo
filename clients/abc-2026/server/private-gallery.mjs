import {timingSafeEqual} from 'node:crypto';

const baseHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer'};
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function cookieName(slug){return `northe_abc_${slug}`;}
export function authorized(request,slug,token){
  const cookie=(request.headers.get('cookie')||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName(slug)+'='));
  return equal(cookie?.slice(cookie.indexOf('=')+1),token);
}
export function lockedPage(){return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Seu álbum · Northe</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#063db6;color:#fff9ed;font:18px/1.5 system-ui;text-align:center}main{max-width:480px;padding:32px}h1{font-size:clamp(30px,5vw,46px);line-height:1.1;color:#ffcd37}p{margin:24px 0}strong{letter-spacing:-1px}</style><main><h1>Um momento só seu.</h1><p>Abra o link individual que você recebeu para ver as fotos da formatura.</p><strong>made by Northe</strong></main></html>`;}
function response(body,status=200,extra={}){return new Response(body,{status,headers:{...baseHeaders,...extra}});}
export function createGalleryHandler({albums,pages,readBlob,signZip,pathPrefix='',allowNamedEntry=false}){
  return async function handle(request){
    const url=new URL(request.url),slug=url.searchParams.get('album'),kind=url.searchParams.get('kind'),album=albums[slug];
    if(!['GET','HEAD'].includes(request.method))return response('Método indisponível',405,{'Allow':'GET, HEAD'});
    if(!Object.hasOwn(albums,slug)||!album||!/^[a-z0-9-]+$/.test(slug||''))return response('Álbum indisponível',404);
    const cleanPath=`${pathPrefix}/${slug}/`;
    if(kind==='page'){
      const supplied=url.searchParams.get('chave');
      if(allowNamedEntry&&url.searchParams.has('chave'))return response(null,303,{'Location':cleanPath});
      if(allowNamedEntry||equal(supplied,album.accessKey))return response(request.method==='HEAD'?null:pages[slug],200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':`${cookieName(slug)}=${album.accessKey}; Path=${cleanPath}; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`});
      if(!authorized(request,slug,album.accessKey))return response(request.method==='HEAD'?null:lockedPage(),401,{'Content-Type':'text/html; charset=utf-8'});
      return response(request.method==='HEAD'?null:pages[slug],200,{'Content-Type':'text/html; charset=utf-8'});
    }
    if(!authorized(request,slug,album.accessKey))return response('Abra seu link individual.',401);
    if(kind==='album')return response(request.method==='HEAD'?null:JSON.stringify(album.manifest),200,{'Content-Type':'application/json; charset=utf-8'});
    if(kind==='zip'){
      if(request.method==='HEAD')return response(null,200,{'Content-Type':'application/zip','Content-Length':String(album.originals.size),'Content-Disposition':`attachment; filename="${escape(album.originals.pathname)}"`});
      return response(null,302,{'Location':await signZip(album.originals.pathname)});
    }
    if(!['gallery','original'].includes(kind))return response('Arquivo indisponível',404);
    const file=url.searchParams.get('file'),archive=kind==='gallery'?album.gallery:album.originals;
    if(!file||file.includes('/')||file.includes('\\')||!Object.hasOwn(archive.files,file))return response('Arquivo indisponível',404);
    const entry=archive.files[file],headers={'Content-Type':'image/jpeg','Content-Disposition':`${kind==='original'?'attachment':'inline'}; filename="${escape(file)}"`};
    if(request.method==='HEAD')return response(null,200,{...headers,'Content-Length':String(entry.size)});
    const blob=await readBlob(archive.pathname,{headers:{Range:`bytes=${entry.start}-${entry.end}`},abortSignal:request.signal});
    const expected=`bytes ${entry.start}-${entry.end}/${archive.size}`;
    if(!blob?.stream||blob.headers.get('content-range')!==expected||Number(blob.headers.get('content-length'))!==entry.size){
      await blob?.stream?.cancel();return response('Não foi possível carregar esta foto. Tente novamente.',502);
    }
    if(kind==='gallery'){headers['Content-Length']=String(entry.size);headers['Cache-Control']='private, max-age=86400';headers['Vary']='Cookie';}
    return response(blob.stream,200,headers);
  };
}
