import test from 'node:test';
import assert from 'node:assert/strict';
import {createUploadHandler} from '../server/private-upload.mjs';
const key='test-setup-key';
const albums={sample:{gallery:{pathname:'gallery.zip',size:123},originals:{pathname:'originals.zip',size:456}}};
const request=(pathname,authorization=key)=>new Request('https://example.test/api/index?setup=1',{method:'POST',headers:{Authorization:'Bearer '+authorization,'Content-Type':'application/json'},body:JSON.stringify({pathname})});
test('upload helper rejects unauthorized requests and unlisted files before issuing credentials',async()=>{
 let calls=0;const h=createUploadHandler({key,albums,issueSignedToken:()=>{calls++;},presignUrl:()=>{},head:()=>{}});
 assert.equal((await h(request('gallery.zip','wrong-key'))).status,404);assert.equal((await h(request('../outside.zip'))).status,404);assert.equal(calls,0);
});
test('temporary upload is scoped to the exact private archive, operation and size',async()=>{
 let issued,presigned;const h=createUploadHandler({key,albums,storeId:'store_test',issueSignedToken:async options=>{issued=options;return {delegationToken:'test'};},presignUrl:async(token,options)=>{presigned=options;return {presignedUrl:'https://example.test/signed-upload'};},head:()=>{}});
 const r=await h(request('gallery.zip'));assert.equal(r.status,200);assert.equal((await r.json()).expectedBytes,123);assert.deepEqual(issued.operations,['put']);assert.equal(issued.pathname,'gallery.zip');assert.equal(issued.maximumSizeInBytes,123);assert.deepEqual(issued.allowedContentTypes,['application/zip']);assert.equal(issued.storeId,'store_test');assert.equal(presigned.access,'private');assert.equal(presigned.addRandomSuffix,false);assert.equal(presigned.allowOverwrite,false);assert.ok(issued.validUntil>Date.now()&&issued.validUntil<=Date.now()+600000);
});
test('disabled upload helper stays unavailable even with a formerly valid key',async()=>{
 const h=createUploadHandler({key:null,albums});assert.equal((await h(request('gallery.zip'))).status,404);
});
