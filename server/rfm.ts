import { localDay } from './overviewDates.ts'
import type { Tables,Row } from './demoStaff.ts'
import type { Rfm,Segment } from '../src/domain/analytics.ts'
export const thresholds={version:'demo-rfm-1',r:[14,30,60,120],f:[1,2,3,5,8],m:[10000,25000,45000,70000]} as const
export const timestamp=(value:unknown)=>typeof value==='string'?Date.parse(value):NaN
export function group(rows:Row[],key:string){
  const map=new Map<Row[string],Row[]>()
  for(const row of rows){const found=map.get(row[key]);if(found)found.push(row);else map.set(row[key],[row])}
  return map
}
export const segmentFor=(r:number,f:number):Segment=>r>=4&&f>=4?'champions':
  r>=3&&f>=3?'loyal':r>=4&&f===1?'new':r>=4?'potential':
  r===3?'attention':f>=3?'risk':r===2?'sleeping':'lost'
export const dayDistance=(date:number,end:number)=>(Date.parse(localDay(end-1))-Date.parse(localDay(date)))/86400000
export function scoreRfm(days:number,frequency:number,money:number,end:number):Rfm|null{
  if(days<0||frequency<1||money<=0)return null
  const r=5-thresholds.r.filter(value=>days>value).length
  const f=thresholds.f.filter(value=>frequency>=value).length
  const m=1+thresholds.m.filter(value=>money>=value).length
  return {r,f,m,code:''+r+f+m,score:r+f+m,days,frequency,money,segment:segmentFor(r,f),asOf:new Date(end).toISOString()}
}
export function createRfm(t:Tables){
  const items=group(t.reservation_items,'reservation_id'),events=group(t.reservation_status_events,'reservation_id')
  const payments=group(t.payment_records,'reservation_id'),redemptions=group(t.promotion_redemptions,'reservation_id')
  const packages=new Map(t.packages.map(row=>[row.id,row]))
  const profiles=new Map(t.students.map(row=>[row.id,row]))
  const byStudent=new Map<string,{id:string;date:number;gross:number;business:string;category:string;payments:Row[];discounts:Row[]}[]>()
  for(const row of t.reservations){
    if(row.kind!=='standard'||!profiles.has(row.student_id))continue
    const date=timestamp((events.get(row.id)??[]).find(event=>event.status==='delivered')?.occurred_at)
    if(!Number.isFinite(date))continue
    const lines=(items.get(row.id)??[]).filter(item=>item.kind==='standard'&&Number(item.unit_price_kurus)>0&&Number(item.delivered_quantity)>0)
    const gross=lines.reduce((sum,item)=>sum+Number(item.delivered_quantity)*Number(item.unit_price_kurus),0)
    if(!gross)continue
    const id=String(row.student_id),rows=byStudent.get(id)??[]
    rows.push({id:String(row.id),date,gross,business:String(row.business_id),category:String(packages.get(lines[0]?.package_id)?.category??''),
      payments:payments.get(row.id)??[],discounts:redemptions.get(row.id)??[]})
    byStudent.set(id,rows)
  }
  for(const rows of byStudent.values())rows.sort((a,b)=>a.date-b.date||a.id.localeCompare(b.id))
  function history(id:string,end:number){return (byStudent.get(id)??[]).filter(row=>row.date<end)}
  function value(row:ReturnType<typeof history>[number],end:number){
    const paid=row.payments.filter(item=>['paid','simulated_paid'].includes(String(item.status))&&timestamp(item.occurred_at)<end&&Number(item.amount_kurus)>0)
    const paidValues=[...new Set(paid.map(item=>Number(item.amount_kurus)))]
    const deductions=row.discounts.filter(item=>timestamp(item.used_at)<end&&timestamp(item.used_at)<=row.date&&Number(item.discount_kurus)>0)
    const net=row.gross-deductions.reduce((sum,item)=>sum+Number(item.discount_kurus),0)
    if(paidValues.length===1&&paidValues[0]<=row.gross&&paidValues[0]<row.gross)return paidValues[0]
    return net>0?net:row.gross
  }
  function score(id:string,start:number,end:number){
    const rows=history(id,end)
    const last=rows.at(-1)
    const period=rows.filter(row=>row.date>=start)
    return last?scoreRfm(dayDistance(last.date,end),period.length,period.reduce((sum,row)=>sum+value(row,end),0),end):null
  }
  return {score,history,profiles}
}
