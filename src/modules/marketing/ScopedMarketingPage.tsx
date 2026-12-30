import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ChartNoAxesCombined } from 'lucide-react'
import { ChartCard } from '../../components/charts/ChartCard'
import type { ChartId } from '../../components/charts/chartDefinitions'
import { ErrorState, PageHeader, SkeletonLoader } from '../../components/ui/Feedback'
import { DetailDrawer } from '../../components/ui/Modal'
import { KPICard } from '../../components/ui/KPICard'
import type { OverviewChart } from '../../domain/overview'
import { OverviewTable } from '../overview/OverviewPlot'
import { OverviewVisuals } from '../overview/OverviewVisuals'
import { useDemoQuery } from '../students/useStudentsQuery'

const pages:Record<string,{endpoint:string;title:string;blocks:string[]}> = {
  '/ogrenciler':{endpoint:'students',title:'Öğrenciler',blocks:['segments','behavior']},
  '/isletmeler':{endpoint:'businesses',title:'İşletmeler',blocks:['businesses','demand']},
  '/rezervasyonlar':{endpoint:'reservations',title:'Rezervasyonlar',blocks:['outcome','demand']},
  '/askida-paket':{endpoint:'suspended',title:'Askıda Paket',blocks:['participation','solidarity']},
  '/analitik':{endpoint:'analytics',title:'Analitik',blocks:['segments','behavior']},
}
const definitions:Record<string,{id:ChartId;title:string;unit:string}> = {
  segments:{id:'G14',title:'RFM segment dağılımı',unit:'Öğrenci'},
  behavior:{id:'G21',title:'Ücretli alışveriş sıklığı',unit:'Öğrenci'},
  businesses:{id:'G08',title:'İşletmelere göre standart teslimler',unit:'Rezervasyon'},
  demand:{id:'G03',title:'Kategoriye göre standart rezervasyon talebi',unit:'Rezervasyon'},
  outcome:{id:'G04',title:'Standart rezervasyon sonuçları',unit:'Rezervasyon'},
  participation:{id:'G13',title:'Gönüllü katılım sıklığı',unit:'Gönüllü'},
  solidarity:{id:'G05',title:'Askıda paket teslim durumu',unit:'Paket'},
}
type Summary={period:string;blocks:{key:string;rows:{label:string;value:number}[]}[]}
const number=new Intl.NumberFormat('tr-TR')
const percent=new Intl.NumberFormat('tr-TR',{style:'percent',maximumFractionDigits:1})

export function ScopedMarketingPage(){
  const {pathname}=useLocation()
  const page=pages[pathname]
  const {result,retry}=useDemoQuery<Summary>(page?'/api/demo/'+page.endpoint+'/aggregate':null)
  const [selected,setSelected]=useState<string>()
  if(!page)return null
  const data=result?.data
  const comparison=page.endpoint==='analytics'
  const chartFor=(key:string):OverviewChart=>{
    const definition=definitions[key]
    const rows=data?.blocks.find(block=>block.key===key)?.rows??[]
    return {id:'G03',series:[definition.unit],state:rows.length?'ready':'unavailable',
      rows:rows.map(row=>({label:row.label,values:[row.value]}))}
  }
  const detail=selected&&page.blocks.includes(selected)?definitions[selected]:undefined
  const rows=(key:string)=>data?.blocks.find(block=>block.key===key)?.rows??[]
  const count=(key:string)=>rows(key).length?rows(key).reduce((sum,row)=>sum+row.value,0):null
  const repeat=rows('behavior').find(row=>row.label==='Tekrar alışveriş')
  const cohort=count('behavior'), delivered=rows('solidarity').find(row=>row.label==='Teslim edilen')
  const units=count('solidarity'), categories=rows('demand')
  const cards:Record<string,{label:string;value:string|null}[]> = {
    students:[{label:'Ücretli alışveriş yapan öğrenci',value:cohort===null?null:number.format(cohort)},
      {label:'Tekrar alışveriş yapan öğrenci',value:repeat?number.format(repeat.value):null}],
    analytics:[{label:'Tekrar alışveriş payı',value:cohort&&repeat?percent.format(repeat.value/cohort):null},
      {label:'En büyük RFM segmenti',value:rows('segments')[0]?.label??null}],
    businesses:[{label:'Yayımlanan işletmeler',value:rows('businesses').length?number.format(rows('businesses').length):null},
      {label:'Standart teslimler',value:count('businesses')===null?null:number.format(count('businesses')!)}],
    reservations:[{label:'Yayımlanan paket kategorileri',value:categories.length?number.format(categories.length):null},
      {label:'En çok talep gören kategori',value:categories[0]?.label??null}],
    suspended:[{label:'Katkı kaydı bulunan gönüllü',value:count('participation')===null?null:number.format(count('participation')!)},
      {label:'Teslim edilen paket payı',value:units&&delivered?percent.format(delivered.value/units):null}],
  }
  return <div className="overview-page scoped-marketing" data-comparison={comparison}>
    <PageHeader title={page.title} description={data?.period}/>
    {!result&&<SkeletonLoader label="Toplu veriler yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data&&<section className="bento-grid kpi-grid" aria-label="Temel göstergeler">
      {cards[page.endpoint].map((card,index)=><KPICard key={card.label} label={card.label}
        value={card.value??'Ölçüm yok'} icon={ChartNoAxesCombined} emphasis={index===0}/>)}
    </section>}
    {data&&<div className="bento-grid overview-charts">{page.blocks.map(key=>{
      const definition=definitions[key], chart=chartFor(key)
      return <ChartCard key={key} {...definition} detailsOnly details={{open:()=>setSelected(key)}}
        state={chart.rows.length?{kind:'ready',plot:<OverviewVisuals chart={chart} displayAs={comparison?'shares':'bars'} onSelect={()=>setSelected(key)}/>,
          table:<OverviewTable rows={chart.rows} series={chart.series} name={definition.title}/>}:
          {kind:'unavailable',message:'Güvenli yayımlanabilir ölçüm yok.'}}/>
    })}</div>}
    <DetailDrawer title={detail?.title??'Detay'} open={Boolean(detail)} onClose={()=>setSelected(undefined)}>
      {detail&&selected&&<>
        <p className="supporting-text">{data?.period}</p>
        <OverviewVisuals chart={chartFor(selected)} displayAs={comparison?'shares':'bars'}/>
        <OverviewTable rows={chartFor(selected).rows} series={[detail.unit]} name={detail.title}/>
      </>}
    </DetailDrawer>
  </div>
}
