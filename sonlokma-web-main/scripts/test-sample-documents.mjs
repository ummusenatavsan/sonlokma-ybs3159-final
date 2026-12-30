import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {studentReviewHandler} from '../supabase/functions/_shared/student-review.mjs';
import {sampleType,accepts,samples} from '../js/test-documents.js';
const user=crypto.randomUUID(), db=new Map(), storage=new Map();
const handler=studentReviewHandler({presentation:true,syntheticEnabled:true,origins:[],url:'https://test.invalid',serviceKey:'fixture',publicKey:'public'},async(url,opt)=>{
 const userRole=opt.headers.Authorization;
 if(url.pathname==='/auth/v1/user')return Response.json({id:user,email_confirmed_at:'test'});
 if(url.pathname.includes('student_profiles'))return Response.json([{profile_id:user,verification_status:'not_submitted'}]);
 if(url.pathname.includes('/storage/')){
   const path=url.pathname.split('/').slice(-2).join('/');
   if(opt.method==='POST'){storage.set(path,opt.body);return Response.json({})}
   return new Response(storage.get(path));
 }
 const data=JSON.parse(opt.body);
 if(url.pathname.endsWith('submit_scanned_student_verification')){
   const path=user+'/'+data.request_uuid+'.'+data.file_ext;
   assert(storage.has(path));db.set(data.request_uuid,path);return Response.json(data.request_uuid);
 }
 if(url.pathname.endsWith('admin_student_review_document')&&userRole==='Bearer admin')return Response.json(db.get(data.request_uuid));
 return new Response(null,{status:403});
});
const invoke=(body,role='student')=>handler(new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer '+role,'Content-Type':'application/json'},body:JSON.stringify(body)}));
for(const [ext,info] of Object.entries(samples)){
 const bytes=readFileSync(new URL('../assets/test/ogrenci.'+ext,import.meta.url));
 assert(await accepts(new File([bytes],'test.'+ext,{type:info.mime})));
 const requestId=crypto.randomUUID(), body={operation:'submit_fixture',requestId,sample:bytes.toString('base64')};
 assert.equal((await invoke(body)).status,200);
 const view={operation:'preview',requestId};
 assert.equal((await invoke(view)).status,403);
 const res=await invoke(view,'admin');assert.equal(res.status,200);
 assert.equal(await sampleType(new Uint8Array(await res.arrayBuffer())),ext);
 bytes[bytes.length-1]^=1;
 assert.equal((await invoke({...body,sample:bytes.toString('base64')})).status,415);
 console.log(ext,'OK');
}
assert.equal(storage.size,3);
assert.equal((await invoke({sample:'a'.repeat(20001)})).status,400);
