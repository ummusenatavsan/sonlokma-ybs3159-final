import { useState } from 'react'
import { AccessibleTabs } from '../../components/ui/AccessibleTabs'
import { EmptyState, ErrorState, SkeletonLoader } from '../../components/ui/Feedback'
import { ChartFocusDialog, ConfirmDialog, DetailDrawer } from '../../components/ui/Modal'
import { businessBadgeNames, businessBadges, resultNames, type BusinessList, type BusinessPoint, type BusinessProfile } from '../../domain/businesses'
import { useDemoQuery } from '../students/useStudentsQuery'
import { BusinessBadgeMark, businessDate, measure, TrustChart } from './BusinessCharts'

const images = import.meta.glob<string>('../../../assets/image/urunler/*.webp', { eager: true, query: '?url', import: 'default' })
const productImage = (path: string) => images['../../../' + path]
const partnership = (value: string) => ({ archived: 'Arşivde', unverified: 'Doğrulama kaydı yok', verified: 'Doğrulanmış', active: 'Aktif' })[value] ?? value

export function BusinessTable({ rows, onProfile }: { rows: BusinessPoint[]; onProfile: (id: string) => void }) {
  const trust = rows.some(row => row.trust !== undefined)
  const rating = rows.some(row => row.rating !== null)
  return <div className="biz-table-scroll"><table className="biz-table biz-directory-table">
    <caption className="sr-only">Yetkili işletmeler</caption>
    <thead><tr><th scope="col">İşletme</th><th scope="col">Rozet</th>{trust && <th scope="col">Güven</th>}
      {rating && <th scope="col">Katalog puanı</th>}<th scope="col">Rezervasyon</th><th scope="col">Fiziksel paket</th>
      <th scope="col">Teslim başarısı</th><th scope="col">Profil</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}><th scope="row">{row.name}</th>
      <td><BusinessBadgeMark code={row.badge} /></td>{trust && <td>{measure(row.trust ?? null)}</td>}
      {rating && <td>{measure(row.rating)}</td>}<td>{measure(row.reservations)}</td><td>{measure(row.physical)}</td>
      <td>{measure(row.success,'percent')}</td><td><button className="text-action" type="button"
        aria-label={row.name + ' profilini gör'} onClick={() => onProfile(row.id)}>Profili Gör</button></td></tr>)}</tbody>
  </table></div>
}

export function BusinessDirectory({ open, query, admin, categories, revision, onClose, onProfile }: {
  open: boolean; query: string; admin: boolean; categories: string[]; revision: number; onClose: () => void; onProfile: (id: string) => void
}) {
  const [page,setPage] = useState(1)
  const [form,setForm] = useState({ q:'', badge:'', category:'', minTrust:'', maxTrust:'', sort:'name' })
  const [filters,setFilters] = useState(form)
  const params = new URLSearchParams(query)
  params.set('page', String(page)); params.set('rev', String(revision))
  for (const [key,value] of Object.entries(filters)) if (value && !params.has(key)) params.set(key,value)
  const { result,retry } = useDemoQuery<BusinessList>(open ? '/api/demo/businesses?' + params : null)
  const data = result?.data
  const update = (key: keyof typeof form,value: string) => setForm(current => ({ ...current, [key]: value }))
  return <ChartFocusDialog title="İşletme listesi" open={open} onClose={onClose}>
    <form className="biz-form" onSubmit={event => { event.preventDefault(); setFilters(form); setPage(1) }}>
      <label>İşletme adı veya kodu<input maxLength={100} value={form.q} onChange={e => update('q',e.target.value)} /></label>
      {!new URLSearchParams(query).has('badge') && <label>Rozet<select value={form.badge} onChange={e => update('badge',e.target.value)}>
        <option value="">Tümü</option>{businessBadges.map(badge => <option key={badge} value={badge}>{businessBadgeNames[badge]}</option>)}
      </select></label>}
      {!new URLSearchParams(query).has('category') && <label>Kategori<select value={form.category} onChange={e => update('category',e.target.value)}>
        <option value="">Tümü</option>{categories.map(item => <option key={item}>{item}</option>)}
      </select></label>}
      {admin && <><label>En az güven<input type="number" min="0" max="100" value={form.minTrust} onChange={e => update('minTrust',e.target.value)} /></label>
        <label>En çok güven<input type="number" min="0" max="100" value={form.maxTrust} onChange={e => update('maxTrust',e.target.value)} /></label></>}
      <label>Sırala<select value={form.sort} onChange={e => update('sort',e.target.value)}>
        <option value="name">İşletme adı</option><option value="physical">Fiziksel paket</option><option value="success">Teslim başarısı</option>
        {admin && <option value="trust">Güven puanı</option>}
      </select></label><button className="button" type="submit">Uygula</button>
    </form>
    {open && !result && <SkeletonLoader label="İşletme listesi yükleniyor" />}
    {result?.error && <ErrorState message={result.error} onRetry={retry} />}
    {data && (data.rows.length ? <><BusinessTable rows={data.rows} onProfile={onProfile} />
      <nav className="biz-pages" aria-label="İşletme sayfaları">
        <button type="button" className="button button-secondary" disabled={data.page <= 1} onClick={() => setPage(data.page-1)}>Önceki</button>
        <span aria-live="polite">{data.page} / {Math.max(1,Math.ceil(data.total/data.pageSize))} · {data.total} işletme</span>
        <button type="button" className="button button-secondary" disabled={data.page*data.pageSize >= data.total} onClick={() => setPage(data.page+1)}>Sonraki</button>
      </nav></> : <EmptyState title="Bu filtrelerle işletme bulunamadı" />)}
  </ChartFocusDialog>
}

export function BusinessDrawer({ id, query, onClose, onSaved }: { id: string | null; query: string; onClose: () => void; onSaved: () => void }) {
  const { result,retry } = useDemoQuery<BusinessProfile>(id ? '/api/demo/businesses/' + encodeURIComponent(id) + '?' + query : null)
  const [notice,setNotice] = useState('')
  return <DetailDrawer title={result?.data ? result.data.point.name + ' · İşletme 360°' : 'İşletme 360°'}
    open={Boolean(id)} onClose={() => { setNotice(''); onClose() }}>
    {notice && <p role="status">{notice}</p>}
    {id && !result && <SkeletonLoader label="İşletme profili yükleniyor" />}
    {result?.error && <ErrorState message={result.error} onRetry={retry} />}
    {result?.data && <Profile key={id} data={result.data} onSaved={() => { setNotice('Profil kaydedildi.'); retry(); onSaved() }} />}
  </DetailDrawer>
}

function Facts({ rows }: { rows: [string,string | number][] }) {
  return <dl className="biz-facts">{rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

function Profile({ data, onSaved }: { data: BusinessProfile; onSaved: () => void }) {
  const [tab,setTab] = useState('profile')
  const [name,setName] = useState(data.point.name)
  const [edit,setEdit] = useState(false)
  const [operation,setOperation] = useState<'archive'|'restore'>()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [page,setPage] = useState(1)
  const { point, trust, finance, windows } = data
  const statuses = Object.entries(point.results) as [keyof typeof resultNames,number][]
  async function save(action: 'rename'|'archive'|'restore') {
    setOperation(undefined); setBusy(true); setError('')
    try {
      const response = await fetch('/api/demo/businesses/' + encodeURIComponent(point.id) + '/change', {
        method:'POST',headers:{ 'Content-Type':'application/json' },body:JSON.stringify({ action, name, version:data.editVersion }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'İşlem tamamlanamadı.')
      onSaved()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'İşlem tamamlanamadı.')
    } finally { setBusy(false) }
  }
  const tabs = [
    { id:'profile', label:'Profil', content:<>
      <div className="biz-profile-hero"><BusinessBadgeMark code={point.badge} size="profile" /><div>
        <h3>{businessBadgeNames[point.badge]}</h3><p>Rozet · {partnership(data.partnership)}</p>
        {data.catalogBadge && <p>Başlangıç katalog rozeti · {businessBadgeNames[data.catalogBadge]}</p>}
      </div></div>
      <Facts rows={[
        ['İşletme kodu',point.code ?? 'Kaynak kodu yok'], ['Katalog referans puanı',measure(point.rating)],
        ...(trust ? [['SonLokma güven puanı',measure(trust.current)] as [string,string]] : []),
        ['Fiziksel paket',measure(point.physical)], ['Teslim başarısı',measure(point.success,'percent')],
        ['Standart rezervasyon',data.standard], ['Askıda rezervasyon',data.suspended],
        ...(data.address !== undefined ? [['Adres',data.address ?? 'Bilgi mevcut değil'],['Telefon',data.phone ?? 'Bilgi mevcut değil']] as [string,string][] : []),
      ]}/>
    </> },
    { id:'performance', label:'Performans', content:<>
      <Facts rows={statuses.map(([key,value]) => [resultNames[key],value])} />
      <p className="supporting-text">Teslim başarısı = teslim / (teslim + iptal + gelmedi). Ayrılmış ve olay zamanı belirsiz kayıtlar payda dışıdır.</p>
      {windows && <Facts rows={[
        ['Zamanında teslim',measure(windows.measured ? windows.onTime/windows.measured*100 : null,'percent')],
        ['Zamanında / ölçülebilir',windows.onTime + ' / ' + windows.measured],
        ['Pencere ve zaman kanıtı eksik',windows.unknown],
      ]} />}
    </> },
    { id:'packages', label:'Paketler', content:data.packages.length ? <div className="biz-catalog">{data.packages.map(pack =>
      <article key={pack.name} className="card biz-package">
        {productImage(pack.image) && <img src={productImage(pack.image)} alt={pack.name} />}
        <div><p className="supporting-text">{pack.category}</p><h3>{pack.name}</h3>
          <p>Katalog fiyatı · {measure(pack.price,'money')}</p><p>{pack.contents.join(' · ')}</p>
          <p className="supporting-text">{pack.reservations} rezervasyon · {pack.physical} fiziksel teslim</p>
        </div></article>)}</div> : <EmptyState title="Bu kapsamda paket bulunamadı" /> },
  ]
  if (data.reservations) {
    const rows = data.reservations
    tabs.push({ id:'reservations', label:'Rezervasyonlar', content: rows.length ? <>
      <ul className="biz-history">{rows.slice((page-1)*8,page*8).map(item => <li key={item.id}>
        <strong>{businessDate(item.date)}</strong><span>{item.kind === 'standard' ? 'Standart' : 'Askıda'} · {resultNames[item.result]}</span></li>)}</ul>
      <nav className="biz-pages" aria-label="Rezervasyon sayfaları">
        <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page-1)}>Önceki</button>
        <span>{page} / {Math.ceil(rows.length/8)}</span>
        <button className="button button-secondary" type="button" disabled={page*8 >= rows.length} onClick={() => setPage(page+1)}>Sonraki</button>
      </nav>
    </> : <EmptyState title="Bu dönemde rezervasyon yok" /> })
  }
  if (data.complaints) tabs.push({ id:'trust', label:trust ? 'Güven ve Destek' : 'Destek', content:<>
    {trust && <><TrustChart baseline={trust.baseline} moves={trust.moves} />
      {trust.reasons.length > 0 && <ul>{trust.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
      {trust.moves.length > 0 && <div className="biz-table-scroll"><table className="biz-table">
        <caption>Güven hareketleri</caption><thead><tr><th>Tarih</th><th>Olay</th><th>Önce → Sonra</th><th>Değişim</th><th>Telafi</th></tr></thead>
        <tbody>{trust.moves.map((move,i) => <tr key={move.date+i}><td>{businessDate(move.date)}</td><td>{move.category}</td>
          <td>{move.before} → {move.after}</td><td>{move.delta}</td><td>{move.compensation === null ? '—' : '%' + move.compensation}</td></tr>)}</tbody>
      </table></div>}</>}
    <h3>Seçili dönem · doğrulanmış şikâyet ({data.complaints.length})</h3>
    {data.complaints.length ? <ul className="biz-history">{data.complaints.map(item => <li key={item.id}>
      <strong>{item.category}</strong><span>{businessDate(item.date)} · {item.status}{item.compensation !== null ? ' · Telafi %' + item.compensation : ''}</span>
    </li>)}</ul> : <EmptyState title="Doğrulanmış şikâyet bulunamadı" />}
    {data.webReviews&&<><h3>Web prototipi değerlendirmeleri</h3>
      <Facts rows={Object.entries({Olumlu:data.webReviews.positive,Nötr:data.webReviews.neutral,Olumsuz:data.webReviews.negative})
        .map(([label,value])=>[label,String(value)])}/>
    </>}
  </> })
  if (finance) tabs.push({ id:'finance', label:'Finans', content:<>
    <Facts rows={[
      ['Standart teslim hacmi',measure(finance.gross,'money')],['Platform komisyonu',measure(finance.commission,'money')],
      ['Hesaplanan işletme payı',measure(finance.share,'money')],['Askıda finansmanı',measure(finance.contributions,'money')],
      ['Doğrulanmış aktarım',measure(finance.transferred,'money')],
    ]}/>
    <p className="supporting-text">Komisyon teslim edilen ücretli standart rezervasyon başına %15. Askıda komisyonu ve sabit ücret yok.</p>
  </> })
  if (trust) tabs.push({ id:'badges', label:'Rozet geçmişi', content:<ul className="biz-history">{trust.badgeHistory.map((entry,i) =>
    <li key={i}><BusinessBadgeMark code={entry.badge} /><strong>{businessBadgeNames[entry.badge]}</strong>
      <span>{entry.date ? businessDate(entry.date) : 'Başlangıç kademesi'}</span></li>)}</ul> })
  return <>
    <p className="supporting-text">{businessDate(data.from)} – {businessDate(data.to)}</p>
    <AccessibleTabs label="İşletme 360° bölümleri" tabs={tabs} activeId={tab} onChange={setTab} />
    {data.editVersion !== undefined && tab === 'profile' && <section className="biz-management" aria-label="İşletme yönetimi">
      <h3>İşletme yönetimi</h3>
      {data.partnership !== 'archived' && <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEdit(v => !v)}>Adı düzenle</button>}
      <button className="button button-secondary" type="button" disabled={busy}
        onClick={() => setOperation(data.partnership === 'archived' ? 'restore' : 'archive')}>
        {data.partnership === 'archived' ? 'Arşivden çıkar' : 'Arşivle'}</button>
      {edit && <form className="biz-form" onSubmit={event => { event.preventDefault(); void save('rename') }}>
        <label>İşletme adı<input value={name} minLength={2} maxLength={100} required onChange={event => setName(event.target.value)} /></label>
        <button className="button" type="submit" disabled={busy || name.trim() === point.name}>Kaydet</button>
      </form>}
      {busy && <p role="status">Kaydediliyor…</p>}
      {error && <p role="alert">{error}</p>}
      <ConfirmDialog title={operation === 'restore' ? 'Arşivden çıkar' : 'İşletmeyi arşivle'}
        message={operation === 'restore' ? 'Arşiv kaydı geri açılsın mı?' : 'Profil arşivlensin mi? Önceki rezervasyonlar korunur.'}
        confirmLabel={operation === 'restore' ? 'Arşivden çıkar' : 'Arşivle'} open={Boolean(operation)}
        onClose={() => setOperation(undefined)} onConfirm={() => { if (operation) void save(operation) }} />
    </section>}
  </>
}
