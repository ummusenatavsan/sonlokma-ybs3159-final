import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { segments } from '../../domain/analytics'
import { List, Plus, UsersRound, Megaphone,Eye,PackageCheck,UserPlus,Percent } from 'lucide-react'
import { KPICard } from '../../components/ui/KPICard'
import { useDemoSession } from '../../auth/DemoSession'
import { ErrorState, PageHeader, SkeletonLoader, StatusIndicator } from '../../components/ui/Feedback'
import { ChartFocusDialog } from '../../components/ui/Modal'
import { PeriodDates, PeriodSelector, type DateDraft } from '../../components/ui/PeriodControls'
import type { OverviewPreset } from '../../domain/overview'
import { channels,emptyPlan,noRules,type AudienceRules,type CampaignDetail,type CampaignOverview,type Plan } from '../../domain/marketing'
import { useDemoQuery } from '../students/useStudentsQuery'
import { AudienceBuilder,CampaignDirectory,CampaignDrawer,CampaignTable,planWith,Wizard } from './CampaignPanels'
import { channelName,Efficiency,format,Funnel,marketDate,Ranking } from './MarketingCharts'
import './marketing.css'

const metricIcons=[Megaphone,UsersRound,Eye,PackageCheck,UserPlus,Percent]
const opportunityNotes:Record<string,string>={never:'Ücretli alışverişi bulunmayanlar',risk:'Son alışverişi 45–59 gün önce olanlar',
  passive:'60 gün ve üzeri alışveriş yapmayanlar',recent:'Son 44 günde alışveriş yapanlar'}
export function MarketingPage(){
  const {session}=useDemoSession()
  const admin=session?.role==='ADMIN'
  const scoped=session?.sunum&&session.role==='MARKETING'
  const [url]=useSearchParams()
  const segment=url.get('segment')??''
  const targetLife=url.get('life')??'',targetCategory=url.get('category')??'',targetCut=url.get('cut')
  const union=url.get('union')??'',targetChannel=url.get('channel')==='e-posta'?'e-posta':'uygulama'
  const [preset,setPreset]=useState<OverviewPreset>('all'),[draft,setDraft]=useState<DateDraft>(),[period,setPeriod]=useState<DateDraft>()
  const [channel,setChannel]=useState(''),[revision,setRevision]=useState(0)
  const [directory,setDirectory]=useState(false),[audience,setAudience]=useState<{rules:AudienceRules;channel:string;goal:string}|undefined>(
    ()=>Object.hasOwn(segments,segment)||['never','risk','passive','recent'].includes(targetLife)||targetCategory||union?
      {rules:{...noRules,rfm:Object.hasOwn(segments,segment)?segment:'',life:targetLife,category:targetCategory,union},channel:targetChannel,
        goal:targetCategory?'Kategori fırsatı':({never:'İlk sipariş',passive:'Yeniden kazanım',recent:'Sadakat'} as Record<string,string>)[targetLife||union]??'Yeniden etkileşim'}:undefined)
  const [expanded,setExpanded]=useState(false)
  const [active,setActive]=useState<string>(),[profile,setProfile]=useState<string|null>(null)
  const [wizard,setWizard]=useState<{plan:Plan;edit?:CampaignDetail}>()
  const [notice,setNotice]=useState('')
  const params=new URLSearchParams({preset,compare:'0',rev:String(revision)})
  if(preset==='custom'&&period){params.set('from',period.from);params.set('to',period.to)}
  if(channel)params.set('channel',channel)
  const query=params.toString()
  const {result,retry}=useDemoQuery<CampaignOverview>(session?'/api/demo/marketing/overview?'+query:null)
  const data=result?.data
  const measured=data?.rows.filter(row=>row.reach!==null)??[]
  const focus=measured.find(row=>row.id===active)??measured.find(row=>row.stages.length)??measured[0]
  const opportunityTotal=data?.opportunities.reduce((sum,row)=>sum+row.eligible,0)??0
  return <div className="marketing-page" data-finance={admin}>
    <PageHeader title="Pazarlama" actions={<div className="overview-controls">
      <PeriodSelector value={draft?'custom':preset} onChange={value=>{
        if(value==='custom')setDraft({from:data?.from??'2026-01-01',to:data?.to??'2026-12-24'})
        else{setDraft(undefined);setPreset(value)}
      }}/>
      <button type="button" className="button button-secondary" onClick={()=>setDirectory(true)}><List size={16} aria-hidden="true"/> Kampanyaları Gör</button>
      {!scoped&&<button type="button" className="button" disabled={!data} onClick={()=>setWizard({plan:emptyPlan})}><Plus size={16} aria-hidden="true"/> Yeni Kampanya Oluştur</button>}
    </div>}/>
    {draft&&<PeriodDates draft={draft} onChange={setDraft} onApply={()=>{setPeriod(draft);setPreset('custom')}}/>}
    <div className="market-context" aria-live="polite">
      <StatusIndicator tone="info" label="Bandırma"/>
      <details className="source-note"><summary>Veri kaynağı</summary><p>{scoped?'Atanmış tarihsel kampanyalar.':'Sentetik kampanya kayıtları ve yerel planlar.'} Saat dilimi Europe/Istanbul.</p></details>
      {data&&<span>{marketDate(data.from)} – {marketDate(data.to)}{data.partial?' · Kısmi gün':''}</span>}
      <label className="market-select">Kanal<select value={channel} onChange={e=>setChannel(e.target.value)}><option value="">Tümü</option>{channels.map(row=><option key={row} value={row}>{channelName(row)}</option>)}</select></label>
      {(channel||draft||preset!=='all')&&<button type="button" className="text-action" onClick={()=>{setChannel('');setDraft(undefined);setPreset('all')}}>Filtreleri temizle</button>}
      {notice&&<span>{notice}</span>}
    </div>
    {!result&&<SkeletonLoader label="Pazarlama analitiği yükleniyor"/>}
    {result?.error&&<ErrorState message={result.error} onRetry={retry}/>}
    {data?.performanceUnavailable&&<ErrorState message="Kampanya performansı Supabase üzerinden alınamadı." onRetry={retry}/>}
    {data&&<>
      <section className="market-kpis" aria-label="Pazarlama göstergeleri">{data.metrics.map((row,i)=><KPICard key={row.label}
        label={row.label} value={format(row.value,row.unit)} icon={metricIcons[i]} emphasis={i===0}
        footer={i===5&&data.summary.reached?<small title="Dönüşen benzersiz öğrenci / erişilen benzersiz öğrenci">{data.summary.converted} / {data.summary.reached} öğrenci</small>:undefined}/>)}</section>
      <div className="bento-grid market-bento">
        <section className="card market-panel market-rank-panel" aria-label="Kampanya karşılaştırması">
          <header><h2>Kampanya karşılaştırması</h2><button className="text-action" type="button" onClick={()=>setExpanded(true)}>Detayları Gör ↗</button></header>
          <Ranking rows={data.rows} admin={admin} scoped={scoped} onOpen={setProfile}/>
        </section>
        <section className="card market-panel" aria-label="Kampanya dönüşümü">
          <header><h2>Kampanya dönüşümü</h2>{focus&&<button className="text-action" type="button" onClick={()=>setProfile(focus.id)}>Detayları Gör ↗</button>}</header>
          {measured.length>0&&<label className="market-select">Kampanya seçimi<select value={focus?.id} onChange={e=>setActive(e.target.value)}>
            {measured.map(row=><option key={row.id} value={row.id}>{row.name} · {marketDate(row.from)}</option>)}</select></label>}
          <Funnel row={focus} onOpen={setProfile} scoped={scoped}/>
        </section>
        {admin&&<section className="card market-panel" aria-label="Kampanya verimliliği">
          <header><h2>Kampanya verimliliği</h2></header><Efficiency rows={data.rows} onOpen={setProfile}/>
        </section>}
        <section className="card market-panel" aria-label="Kanal performansı"><header><h2>Kanal performansı</h2></header>
          <div className="market-channels">{data.channelPerformance.filter(row=>!channel||row.channel===channel).map(row=>{
            const rate=row.exposures&&row.clicks!==null?row.clicks/row.exposures:null
            return <button key={row.channel} type="button" aria-pressed={channel===row.channel} onClick={()=>setChannel(current=>current===row.channel?'':row.channel)}>
              <span>{channelName(row.channel)}</span><strong>{format(rate,'percent')}</strong>
              {rate!==null&&<meter value={rate} max={Math.max(1,rate)} aria-label="Olay bazlı tıklama oranı"/>}
              <small>{row.channel==='e-posta'?'Gönderim başına tıklama':'Gösterim başına tıklama'} · {format(row.clicks)} / {format(row.exposures)} olay</small>
              {scoped?<small>{row.measuredCampaigns?'Yayımlanabilen '+row.measuredCampaigns+' kampanyanın olay toplamı':'Yayımlanabilen kanal ölçümü yok'}</small>:
                <small>Öğrenci dönüşümü · {format(row.reached&&row.converted!==null?row.converted/row.reached:null,'percent')}
                {row.reached?' · '+row.converted+' / '+row.reached+' öğrenci':''}</small>}
            </button>
          })}</div>
        </section>
        {!scoped&&<section className="card market-panel market-opportunities" aria-label="Yeniden kazanım fırsatları">
          <header><h2>Hedef kitle fırsatları</h2><button type="button" className="button button-secondary" onClick={()=>setAudience({rules:noRules,channel:channel||'uygulama',goal:''})}><UsersRound size={15} aria-hidden="true"/> Hedef kitle oluşturucu</button></header>
          <p className="supporting-text">İzinli adaylar · {channelName(channel||'uygulama')} · seçili kesim</p>
          <div className="market-opportunity-grid">{data.opportunities.map(item=><button key={item.life} type="button"
            onClick={()=>setAudience({rules:{...noRules,life:item.life},channel:channel||'uygulama',goal:item.label})}>
            <span>{item.label}</span><strong>{item.eligible}</strong><small>{opportunityNotes[item.life]}</small>
            <meter max={opportunityTotal||1} value={item.eligible} aria-label={item.label+' izinli kitle payı'}/></button>)}</div>
        </section>}
      </div>
      <ChartFocusDialog title="Kampanya karşılaştırması" open={expanded} onClose={()=>setExpanded(false)}>
        <Ranking rows={data.rows} admin={admin} scoped={scoped} onOpen={id=>{setExpanded(false);setProfile(id)}}/>
        <CampaignTable rows={data.rows} onOpen={id=>{setExpanded(false);setProfile(id)}}/>
      </ChartFocusDialog>
      {!scoped&&<ChartFocusDialog title="Hedef kitle oluşturucu" open={Boolean(audience)} onClose={()=>setAudience(undefined)}>
        {targetCut&&/^20\d{2}-\d{2}-\d{2}$/.test(targetCut)&&<p className="supporting-text">Öneri kesimi {marketDate(targetCut)} · Kanal izni güncel kayıttan hesaplanır.</p>}
        {audience&&<AudienceBuilder categories={data.categories} initial={audience} onPlan={(rules,channel)=>{
          setWizard({plan:{...planWith(rules,channel),goal:audience.goal}});setAudience(undefined)
        }}/>}
      </ChartFocusDialog>}
    </>}
    <CampaignDirectory open={directory} query={query} onClose={()=>setDirectory(false)} onOpen={id=>{setDirectory(false);setProfile(id)}}/>
    <CampaignDrawer id={profile} query={query} onClose={()=>setProfile(null)} onEdit={row=>{if(row.plan){setProfile(null);setWizard({plan:row.plan,edit:row})}}}
      onUpdated={()=>{setRevision(value=>value+1);setNotice('Kampanya durumu güncellendi.')}}/>
    {wizard&&data&&<Wizard initial={wizard.plan} edit={wizard.edit} overview={data} onClose={()=>setWizard(undefined)} onSaved={id=>{
      setWizard(undefined);setRevision(value=>value+1);setProfile(id);setNotice('Kampanya planı kaydedildi.')
    }}/>}
  </div>
}
