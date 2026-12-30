import assert from 'node:assert/strict';
import {studentReviewHandler,syntheticPdf} from '../supabase/functions/_shared/student-review.mjs';
import {accepts,maxPdfSize,submit} from '../js/student-pdf.js';

const user=crypto.randomUUID(), id=crypto.randomUUID();
const settings={url:'https://test.invalid',serviceKey:'test',publicKey:'test',presentation:true,studentPdfEnabled:true,origins:[]};
const calls=[];
const backend=async(url,options)=>{
  calls.push(url.pathname);
  if(url.pathname==='/auth/v1/user')return Response.json({id:user,email_confirmed_at:'test'});
  if(url.pathname.includes('student_profiles'))return Response.json([{profile_id:user,verification_status:'not_submitted'}]);
  if(url.pathname.includes('/storage/')){
    assert.equal(url.pathname,'/storage/v1/object/student-verification-documents/'+user+'/'+id+'.pdf');
    assert.equal(options.headers['x-upsert'],'false');
    return Response.json({});
  }
  assert(url.pathname.endsWith('queue_student_pdf'));
  assert.deepEqual(JSON.parse(options.body),{student_uuid:user,request_uuid:id,file_ext:'pdf'});
  return Response.json(id);
};
const invoke=(body,headers={},options=settings)=>studentReviewHandler(options,backend)(new Request(settings.url,{
  method:'POST',headers:{'Content-Type':'application/pdf','x-request-id':id,authorization:'Bearer test',...headers},body,
}));
const file=new File([syntheticPdf()],'test.pdf',{type:'application/pdf'});
assert(await accepts(file));
assert.equal((await invoke(file,{authorization:''})).status,401);
assert.equal((await invoke(file,{}, {...settings,presentation:false})).status,415);
assert.equal((await invoke('invalid')).status,415);
assert.equal((await invoke(new Uint8Array(maxPdfSize+1))).status,413);
assert(!calls.some(path=>path.includes('/storage/')));
await submit({functions:{invoke:async(name,{body,headers})=>{
  const result=await invoke(body,headers);
  assert.equal(result.status,200);
  return {data:await result.json()};
}}},id,file);
assert.equal(calls.filter(path=>path.includes('/storage/')).length,1);
console.log('PDF OK');
