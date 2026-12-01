import test from 'node:test';
import assert from 'node:assert/strict';
import {albumSlug,resolveAlbum,adjacentIndex,clampZoom} from '../src/album.js';
test('resolves only valid child slugs and respects standalone album pin',()=>{assert.equal(albumSlug('/aluno-a/'),'aluno-a');assert.equal(albumSlug('/abc/aluno-b/'),'aluno-b');assert.equal(albumSlug('/'),'');assert.equal(albumSlug('/..%2faluno-c'),'');assert.equal(albumSlug('/aluno-c','aluno-d'),'aluno-d');});
test('refuses a manifest from a different child',()=>{assert.throws(()=>resolveAlbum({slug:'aluno-d',photos:[]},'https://example.test/aluno-a/album.json','aluno-a'));});
test('photo and ZIP URLs stay inside their individual album',()=>{const a=resolveAlbum({slug:'aluno-a',zip:'album.zip',photos:[{thumb:'fotos/1-mini.jpg',preview:'fotos/1.jpg',original:'originais/1.jpg'}]},'https://example.test/aluno-a/album.json','aluno-a');assert.equal(a.photos[0].original,'https://example.test/aluno-a/originais/1.jpg');assert.equal(a.zip,'https://example.test/aluno-a/album.zip');});
test('navigation wraps correctly and zoom is bounded',()=>{assert.equal(adjacentIndex(0,-1,33),32);assert.equal(adjacentIndex(32,1,33),0);assert.equal(adjacentIndex(0,1,0),0);assert.equal(clampZoom(.5),1);assert.equal(clampZoom(8),4);});
