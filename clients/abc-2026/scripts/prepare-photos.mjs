import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=process.argv[2];
if(!source)throw Error('Source directory is required');
const inventory=JSON.parse(await fs.readFile(path.join(root,'data/drive-inventory.json'),'utf8'));
const faces=JSON.parse(await fs.readFile(path.join(root,'data/faces.json'),'utf8'));
let overrides={};try{overrides=JSON.parse(await fs.readFile(path.join(root,'data/focus-overrides.json'),'utf8'));}catch{}
const counts=[];
for(const child of inventory){
 const slug=child.name.toLowerCase();
 const dest=path.join(root,'public/albums',slug);await fs.mkdir(path.join(dest,'fotos'),{recursive:true});await fs.mkdir(path.join(dest,'originais'),{recursive:true});
 const photos=[];const files=child.files.filter(f=>!f.title.startsWith('._')).sort((a,b)=>a.title.localeCompare(b.title));
 for(const file of files){
  const src=path.join(source,slug,file.title),stem=path.parse(file.title).name;
  const stat=await fs.stat(src);if(stat.size!==Number(file.size))throw Error(`Incomplete photo: ${slug}/${file.title}`);
  const meta=await sharp(src).metadata();const rotated=meta.orientation>=5;const width=rotated?meta.height:meta.width,height=rotated?meta.width:meta.height;
  const found=(faces[src]||[]).filter(f=>f.confidence>.6&&f.width>.025&&f.height>.025).sort((a,b)=>b.width*b.height-a.width*a.height);
  const face=found[0];let focus={x:50,y:34};
  if(face)focus={x:Math.round((face.x+face.width/2)*100),y:Math.round((face.y+face.height*.48)*100)};
  if(overrides[`${slug}/${file.title}`])focus=overrides[`${slug}/${file.title}`];
  const group=found.length>1||overrides._groups?.[`${slug}/${file.title}`]===true;
  const photo={id:file.id,filename:file.title,width,height,focus,faceCount:found.length,group,thumb:`fotos/${stem}-mini.jpg`,preview:`fotos/${stem}.jpg`,original:`originais/${file.title}`,coverScore:face&&!group?face.width*face.height*10-Math.abs(face.x+face.width/2-.5)*.3:-1};
  const preview=path.join(dest,photo.preview),thumb=path.join(dest,photo.thumb),original=path.join(dest,photo.original);
  try{await fs.access(preview);}catch{await sharp(src).rotate().resize({width:2200,height:2200,fit:'inside',withoutEnlargement:true}).jpeg({quality:86,mozjpeg:true}).toFile(preview);}
  try{await fs.access(thumb);}catch{await sharp(src).rotate().resize({width:720,height:900,fit:'inside',withoutEnlargement:true}).jpeg({quality:82,mozjpeg:true}).toFile(thumb);}
  try{await fs.access(original);}catch{await fs.copyFile(src,original);}
  photos.push(photo);
 }
 const cover=photos.find(p=>p.filename===overrides._covers?.[slug])||photos.reduce((best,p)=>!best||p.coverScore>best.coverScore?p:best,null);
 const zip=`Formatura-ABC-${child.name}.zip`;
 const result=spawnSync('python3',['-c',`import sys,zipfile,pathlib\np=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);files=sorted(p.glob('*.jpg'));expected={f.name:f.stat().st_size for f in files}\ntry:\n with zipfile.ZipFile(out) as z: valid={i.filename:i.file_size for i in z.infolist()}==expected and len(z.infolist())==len(files)\nexcept (FileNotFoundError,zipfile.BadZipFile): valid=False\nif not valid:\n temp=out.with_suffix(out.suffix+'.tmp')\n with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_STORED) as z:\n  for f in files:z.write(f,f.name)\n temp.replace(out)`,path.join(dest,'originais'),path.join(dest,zip)],{encoding:'utf8'});
 if(result.status!==0)throw Error(result.stderr);
 const album={name:child.name,slug,cover:cover?.id,zip,photos:photos.map(({coverScore,...p})=>p)};
 await fs.writeFile(path.join(dest,'album.json'),JSON.stringify(album,null,2));counts.push({name:child.name,photos:photos.length,cover:cover?.filename,facesDetected:photos.filter(p=>p.faceCount>0).length});
 console.log(JSON.stringify(counts.at(-1)));
}
for(const name of ['decor-a.png','decor-bc.png']){const p=path.join(root,'public/assets',name);const temp=p+'.tmp';await sharp(p).trim().resize({width:name==='decor-a.png'?420:640,withoutEnlargement:true}).png().toFile(temp);await fs.rename(temp,p);}
await fs.writeFile(path.join(root,'data/preparation-report.json'),JSON.stringify({total:counts.reduce((s,c)=>s+c.photos,0),children:counts},null,2));
