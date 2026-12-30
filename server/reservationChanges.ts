import { demoAnalysisAsOf } from './overviewDates.ts'
import { resolve } from 'node:path'
import { demoJournal } from './demoJournal.ts'
import { demoDirectory, type Staff, type Tables } from './demoStaff.ts'

type Change = { id:string; actor:string; previous:'reserved'; status:'delivered'|'canceled'|'no_show'; time:string; reason:string; version:number }
export function createReservationChanges(root:string,t:Tables,now:()=>number,asOf=demoAnalysisAsOf) {
  const journal=demoJournal<Change>(resolve(demoDirectory(root),'reservation-changes.json'), event=>event.id)
  const source=new Map(t.reservations.map(row=>[row.id,row]))
  function apply(staff:Staff,id:string,body:unknown) {
    if(staff.role!=='ADMIN') return {status:403,error:'Rezervasyon değişikliği için yönetici yetkisi gerekli.'}
    const row=source.get(id)
    if(!row) return {status:404,error:'Rezervasyon bulunamadı.'}
    if(!body || typeof body!=='object') return {status:400,error:'İşlem bilgisi geçersiz.'}
    const input=body as Record<string,unknown>
    const status=input.status
    const reason=typeof input.reason==='string' ? input.reason.trim() : ''
    if((status!=='delivered'&&status!=='canceled'&&status!=='no_show')||reason.length<5||reason.length>240)
      return {status:400,error:'Sonuç ve 5–240 karakter arası gerekçe gerekli.'}
    if(status==='delivered'){
      const window=(t.pickup_windows??[]).find(item=>item.id===row.pickup_window_id&&item.business_id===row.business_id)
      const clock=Math.min(now(),Date.parse(asOf)-1)
      const earliest=Math.max(Date.parse(String(row.booked_at)),Date.parse(String(window?.starts_at??row.scheduled_at_source))||-Infinity)
      if(clock<earliest)return {status:409,error:'Gelecekteki bir teslim tamamlanmış olarak kaydedilemez.'}
    }
    const existing=journal.get(id)
    if(existing && input.version===0 && existing.status===status && existing.reason===reason)
      return {status:200}
    if(input.version!==0||existing||row.kind!=='standard'||row.current_status!=='reserved')
      return {status:409,error:'Yalnızca ayrılmış standart rezervasyonlar bir kez sonuçlandırılabilir.'}
    journal.append({ id, actor:staff.id, previous:'reserved', status, reason, version:1, time:new Date(now()).toISOString() })
    return {status:200}
  }
  return {get:journal.get,apply}
}
