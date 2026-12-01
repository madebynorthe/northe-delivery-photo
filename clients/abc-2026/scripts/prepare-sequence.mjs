import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
const root=path.resolve('public/albums');
for(const slug of await fs.readdir(root)){
 const manifest=path.join(root,slug,'album.json');
 const album=JSON.parse(await fs.readFile(manifest,'utf8'));
 for(const photo of album.photos){
  const data=await sharp(path.join(root,slug,photo.thumb)).resize(9,8,{fit:'fill'}).grayscale().raw().toBuffer();
  let bits=0n;for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits=(bits<<1n)|BigInt(data[y*9+x]>data[y*9+x+1]);
  photo.visualHash=bits.toString(16).padStart(16,'0');
 }
 await fs.writeFile(manifest,JSON.stringify(album,null,2));
 console.log(JSON.stringify({album:slug,photos:album.photos.length,hashes:album.photos.filter(p=>p.visualHash).length}));
}
