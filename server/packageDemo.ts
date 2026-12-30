import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import type {Tables} from './demoStaff.ts'

type Item={id:string;ad:string;fiyat:number;kategori:string;icerikler:string[];olasiAlerjenler:string;isletmeId:string}
export function packageDemo(root:string,tables:Tables){
  const web = JSON.parse(readFileSync(resolve(root,'sonlokma-web-main/data/urunler.json'),'utf8')) as Item[]
  const packages = web.map(p=>{
    const record=tables.packages.find(row=>row.name===p.ad)
    if(!record || !tables.package_price_history.some(row=>row.package_id===record.id && row.kind==='sale' && row.amount_kurus===p.fiyat*100))
      throw Error('Katalog ve CRM fiyatı uyuşmuyor: '+p.ad)
    return {id:p.id,name:p.ad,price:p.fiyat,category:p.kategori,contents:p.icerikler.join(', '),
      allergens:p.olasiAlerjenler,keywords:p.icerikler,start_time:'18:00',end_time:'20:00',shop:p.isletmeId}
  })
  let selected='', recommended=''
  return {
    view:()=>({packages,selected,recommended}),
    update(kind:unknown,id:unknown){
      if(typeof id!=='string'||!packages.some(x=>x.id===id))return false
      if(kind==='web'){selected=id;recommended=''}
      else if(kind==='assistant')recommended=id
      else return false
      return true
    }
  }
}
