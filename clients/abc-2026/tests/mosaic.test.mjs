import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {curatePhotos,masonryLayout} from '../src/mosaic.js';
const albumRoot=new URL('../public/albums/',import.meta.url);
const albums=fs.existsSync(albumRoot)?fs.readdirSync(albumRoot,{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.name.startsWith('.')&&fs.existsSync(new URL(d.name+'/album.json',albumRoot))).map(d=>JSON.parse(fs.readFileSync(new URL(d.name+'/album.json',albumRoot)))):[];
if(!albums.length)albums.push({slug:'sample-album',photos:Array.from({length:30},(_,i)=>({id:`sample-${i}`,filename:`IMG${i}.jpg`,width:i%5===0?3000:2000,height:i%5===0?2000:3000,group:i%4===0,faceCount:i%4===0?3:1,visualHash:BigInt(i*78539).toString(16).padStart(16,'0')}))});
test('curation retains every photo once, preserves source data and remains stable',()=>{
 for(const album of albums){const before=JSON.stringify(album.photos),a=curatePhotos(album.photos,album.slug),b=curatePhotos(album.photos,album.slug);assert.deepEqual(a.map(p=>p.id),b.map(p=>p.id));assert.deepEqual([...a.map(p=>p.id)].sort(),[...album.photos.map(p=>p.id)].sort());assert.equal(new Set(a.map(p=>p.id)).size,album.photos.length);assert.equal(JSON.stringify(album.photos),before);assert.notDeepEqual(a.map(p=>p.id),album.photos.map(p=>p.id));}
});
test('horizontal photos are distributed throughout every gallery',()=>{
 for(const album of albums){const a=curatePhotos(album.photos,album.slug),count=a.filter(p=>p.width/p.height>1.1).length;const actual=a.flatMap((p,i)=>p.width/p.height>1.1?[i]:[]);assert.deepEqual(actual,Array.from({length:count},(_,i)=>Math.floor(i*a.length/count)));}
});
test('masonry preserves aspect ratios, fits the viewport and never overlaps',()=>{
 for(const album of albums)for(const width of [288,358,700,950,1324]){
  const photos=curatePhotos(album.photos,album.slug),layout=masonryLayout(photos,width);assert.equal(layout.items.length,photos.length);
  layout.items.forEach((box,i)=>{assert.ok(box.left>=0&&box.top>=0);assert.ok(box.left+box.width<=width+.01);assert.ok(Math.abs(box.width/box.height-photos[i].width/photos[i].height)<.00001);assert.ok(box.top+box.height<=layout.height+.01);for(const other of layout.items.slice(i+1)){const overlaps=box.left<other.left+other.width-.01&&box.left+box.width>other.left+.01&&box.top<other.top+other.height-.01&&box.top+box.height>other.top+.01;assert.equal(overlaps,false,`${album.slug} at ${width}px`);}});
 }
});
test('empty galleries remain safe during upload',()=>{assert.deepEqual(curatePhotos([],'child'),[]);assert.equal(masonryLayout([],390).height,0);assert.equal(masonryLayout(albums[0].photos,0).items.length,0);});

test('mixed landscape and portrait photos leave no empty cavity inside any masonry column',()=>{
 for(const album of albums)for(const width of [288,358,700,950,1324]){
  const layout=masonryLayout(curatePhotos(album.photos,album.slug),width),gap=width<600?14:22,columnWidth=(width-gap*(layout.columns-1))/layout.columns;
  for(let c=0;c<layout.columns;c++){
   const center=c*(columnWidth+gap)+columnWidth/2,tiles=layout.items.filter(b=>b.left<=center&&b.left+b.width>=center).sort((a,b)=>a.top-b.top);let bottom=0;
   for(const box of tiles){assert.ok(Math.abs(box.top-bottom)<.02,`${album.slug} ${width}px column ${c}: empty gap ${box.top-bottom}`);bottom=box.top+box.height+gap;}
  }
 }
});
