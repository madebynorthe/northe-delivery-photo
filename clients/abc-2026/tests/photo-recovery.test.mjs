import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {act, create} from 'react-test-renderer';
import {build} from 'esbuild';
import fs from 'node:fs/promises';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const compiled = new URL('../qa/photo-recovery-module.mjs',import.meta.url);
await build({entryPoints:[new URL('../src/App.jsx',import.meta.url).pathname],outfile:compiled.pathname,bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic'});
const {PhotoTile} = await import(compiled.href);
test.after(async()=>fs.rm(compiled));
const photo={id:'test',thumb:'/mini.jpg',preview:'/foto.jpg',original:'/original.jpg',filename:'foto.jpg',width:2000,height:3000};
const props={photo,box:{left:0,top:0,width:200,height:300,span:1},index:0,name:'Teste',onOpen:()=>{},reduced:true};

test('failed thumbnail recovers using its own full preview',async()=>{
 let tile;await act(()=>{tile=create(React.createElement(PhotoTile,props));});
 assert.equal(tile.root.findByType('img').props.src,'/mini.jpg');
 await act(()=>tile.root.findByType('img').props.onError());
 assert.equal(tile.root.findByType('img').props.src,'/foto.jpg');
 await act(()=>tile.root.findByType('img').props.onLoad());
 assert.equal(tile.root.findByType('button').props['aria-label'],'Abrir foto 1 de Teste');
 await act(()=>tile.unmount());
});
test('a second failure exposes retry and recovers before opening the same photo',async()=>{
 let tile,opened;await act(()=>{tile=create(React.createElement(PhotoTile,{...props,onOpen:i=>{opened=i;}}));});
 await act(()=>tile.root.findByType('img').props.onError());
 await act(()=>tile.root.findByType('img').props.onError());
 assert.equal(tile.root.findByType('button').props['aria-label'],'Recarregar foto 1 de Teste');
 await act(()=>tile.root.findByType('button').props.onClick());
 assert.match(tile.root.findByType('img').props.src,/^\/foto.jpg\?retry=\d+$/);
 assert.equal(opened,undefined);
 await act(()=>tile.root.findByType('img').props.onLoad());
 await act(()=>tile.root.findByType('button').props.onClick());
 assert.equal(opened,0);
 await act(()=>tile.unmount());
});
test('gallery images are never hidden by an entrance animation',async()=>{
 let tile;await act(()=>{tile=create(React.createElement(PhotoTile,{...props,reduced:false}));});
 const card=tile.root.findAll(node=>typeof node.props.className==='string'&&node.props.className.startsWith('photo-card ')).find(node=>typeof node.type==='string');
 assert.notEqual(card.props.style.opacity,0);
 assert.equal(card.props.style.width,200);
 assert.equal(tile.root.findByType('img').props.loading,'eager');
 await act(()=>tile.unmount());
});

test('thumbnail offers a separate original download without an expand control',async()=>{
 let tile;await act(()=>{tile=create(React.createElement(PhotoTile,props));});
 const download=tile.root.findByType('a');assert.equal(download.props.href,'/original.jpg');assert.equal(download.props.download,'foto.jpg');assert.equal(download.props['aria-label'],'Baixar foto 1 de Teste');assert.equal(tile.root.findByType('button').findAllByType('a').length,0);assert.equal(tile.root.findAll(node=>node.props.className==='expand-photo').length,0);await act(()=>tile.unmount());
});
