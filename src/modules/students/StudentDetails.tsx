import { sourceMode } from '../../auth/sourceMode'
import { useState } from 'react'
import { AccessibleTabs } from '../../components/ui/AccessibleTabs'
import { EmptyState, ErrorState, ProgressIndicator, SkeletonLoader } from '../../components/ui/Feedback'
import { ChartFocusDialog, ConfirmDialog, DetailDrawer } from '../../components/ui/Modal'
import { badges, lifeLabels, verificationLabels, type StudentList, type StudentProfile } from '../../domain/students'
import { segments } from '../../domain/analytics'
import { BadgeMark } from './StudentCharts'
import { useStudentsQuery } from './useStudentsQuery'

const day = (value: string | null | undefined) => value ? new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul',
}).format(new Date(value)) : '—'
const cash = (value: number | null) => value === null ? '—' :
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value / 100)
const badgeName = (id: string) => badges.find(badge => badge.id === id)?.label ?? id
const consent = { granted: 'İzinli', revoked: 'Geri çekildi', denied: 'İzin yok', unknown: 'Bilinmiyor' } as Record<string,string>

export function StudentDirectory({ open, query, support, scopeLabel, revision, onClose, onProfile }: {
  open: boolean; query: string; support: boolean; scopeLabel?: string; revision: number; onClose: () => void; onProfile: (id: string) => void
}) {
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('name')
  const [badge, setBadge] = useState('')
  const [life, setLife] = useState('')
  const [verification, setVerification] = useState('')
  const [after, setAfter] = useState('')
  const params = new URLSearchParams(query)
  params.set('rev', String(revision))
  params.set('page', String(page))
  params.set('sort', sort)
  if (search) params.set('q', search)
  if (badge && !params.has('badge')) params.set('badge', badge)
  if (life && !params.has('life')) params.set('life', life)
  if (verification) params.set('verification', verification)
  if (after) params.set('after', after)
  const { result, retry } = useStudentsQuery<StudentList>(open ? '/api/demo/students?' + params : null)
  const data = result?.data
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  return <ChartFocusDialog title="Öğrenci listesi" open={open} onClose={onClose}>
    {scopeLabel && <p className="supporting-text">{scopeLabel}</p>}
    <form className="student-list-filters" onSubmit={event => { event.preventDefault(); setSearch(draft.trim()); setPage(1) }}>
      <label>Ad, soyad veya öğrenci ID<input value={draft} maxLength={100} onChange={event => setDraft(event.target.value)} /></label>
      <button type="submit" className="button">Ara</button>
      {!new URLSearchParams(query).has('badge') && <label>Rozet<select value={badge}
        onChange={event => { setBadge(event.target.value); setPage(1) }}>
        <option value="">Tümü</option>{badges.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>}
      <label>Doğrulama<select value={verification} onChange={event => { setVerification(event.target.value); setPage(1) }}>
        <option value="">Tümü</option>{Object.entries(verificationLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      {!support && <>
        {!new URLSearchParams(query).has('life') && <label>Yaşam döngüsü
          <select value={life} onChange={event => { setLife(event.target.value); setPage(1) }}>
            <option value="">Tümü</option>{Object.entries(lifeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>}
        <label>Son ücretli teslim · başlangıç<input type="date" value={after} min="2026-01-01"
          onChange={event => { setAfter(event.target.value); setPage(1) }} /></label>
        <label>Sıralama<select value={sort} onChange={event => { setSort(event.target.value); setPage(1) }}>
          <option value="name">Ada göre</option><option value="latest">En yeni ücretli teslim</option><option value="physical">En çok fiziksel teslim</option>
        </select></label>
      </>}
      {(search || badge || life || verification || after || sort !== 'name') && <button type="button" className="text-action"
        onClick={() => { setDraft(''); setSearch(''); setBadge(''); setLife(''); setVerification(''); setAfter(''); setSort('name'); setPage(1) }}>
        Liste filtrelerini temizle</button>}
    </form>
    {open && !result && <SkeletonLoader label="Öğrenci listesi yükleniyor" />}
    {result?.error && <ErrorState message={result.error} onRetry={retry} />}
    {data && data.rows.length === 0 && <EmptyState title="Bu filtrelerle öğrenci bulunamadı" />}
    {data && data.rows.length > 0 && <>
      <div className="student-table-scroll"><table className="student-table">
        <caption className="sr-only">Filtrelenmiş öğrenci listesi</caption>
        <thead><tr><th scope="col">Öğrenci</th><th scope="col">Rozet</th><th scope="col">Doğrulama</th>
          {!support && <><th scope="col">Ücretli teslim</th><th scope="col">Fiziksel teslim</th><th scope="col">Son ücretli teslim</th><th scope="col">Yaşam döngüsü</th></>}
          <th scope="col">Profil</th></tr></thead>
        <tbody>{data.rows.map(row => <tr key={row.id}>
          <th scope="row">{row.name}</th><td><BadgeMark badge={row.badge} /></td><td>{verificationLabels[row.verification]}</td>
          {!support && <><td>{row.paidCount}</td><td>{row.physical}</td><td>{day(row.lastPaid)}</td><td>{row.life && lifeLabels[row.life]}</td></>}
          <td><button type="button" className="text-action" onClick={() => onProfile(row.id)}
            aria-label={row.name + ' profilini gör'}>Profili Gör</button></td>
        </tr>)}</tbody>
      </table></div>
      <nav className="student-pagination" aria-label="Öğrenci sayfaları">
        <button className="button button-secondary" type="button" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>Önceki</button>
        <span aria-live="polite">{data.page} / {totalPages} · {data.total} öğrenci</span>
        <button className="button button-secondary" type="button" disabled={data.page >= totalPages} onClick={() => setPage(data.page + 1)}>Sonraki</button>
      </nav>
    </>}
  </ChartFocusDialog>
}

export function StudentProfileDrawer({ id, dateQuery, onClose, onSaved }: { id: string | null; dateQuery: string; onClose: () => void; onSaved: () => void }) {
  const [saved, setSaved] = useState<string | null>(null)
  const { result, retry } = useStudentsQuery<StudentProfile>(id ? '/api/demo/students/' + encodeURIComponent(id) + '?' + dateQuery : null)
  return <DetailDrawer title={result?.data ? result.data.name + ' · Öğrenci 360°' : 'Öğrenci 360°'} open={Boolean(id)} onClose={() => { setSaved(null); onClose() }}>
    {id && saved === id && <p role="status">Profil değişikliği kaydedildi.</p>}
    {id && !result && <SkeletonLoader label="Öğrenci profili yükleniyor" />}
    {result?.error && <ErrorState message={result.error} onRetry={retry} />}
    {result?.data && <Profile key={id} data={result.data} onSaved={() => { setSaved(id); retry(); onSaved() }} />}
  </DetailDrawer>
}

function Profile({ data, onSaved }: { data: StudentProfile; onSaved: () => void }) {
  const [tab, setTab] = useState('profile')
  const [name, setName] = useState(data.name)
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState<'archive' | 'restore'>()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  async function save(action: 'rename' | 'archive' | 'restore') {
    setConfirm(undefined)
    setPending(true)
    setMessage('')
    try {
      const response = await fetch('/api/demo/students/' + encodeURIComponent(data.id) + '/change', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, version: data.editVersion, ...(action === 'rename' ? { name } : {}) }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Değişiklik kaydedilemedi.')
      onSaved()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Değişiklik kaydedilemedi.')
    } finally {
      setPending(false)
    }
  }
  const analytics = data.privateAnalytics
  const next = badges.find(badge => badge.id === analytics?.nextBadge)
  const fields = [
    [data.code ? 'Öğrenci kodu' : 'Profil referansı', data.code ?? data.id.slice(0, 8)], ['Hesap', data.account === 'active' ? 'Aktif' : data.account === 'archived' ? 'Arşiv' : data.account],
    ['Kayıt tarihi', day(data.createdAt)], ['Doğrulama', verificationLabels[data.verification]],
    ...(data.origin==='website_prototype'?[['Kaynak','Web prototipi']]:[]),
    ...(data.verification === 'verified' ? [['Doğrulama tarihi', data.verifiedAt ? day(data.verifiedAt) :
      data.verifiedObservedAt ? 'Tarih bilinmiyor · gözlem ' + day(data.verifiedObservedAt) : 'Tarih bilinmiyor']] : []),
    ...(analytics ? [['Son ücretli teslim', day(data.lastPaid)], ['Yaşam döngüsü', data.life ? lifeLabels[data.life] : '—']] : []),
  ]
  const tabs = [
    { id: 'profile', label: 'Profil', content: <>
      <div className="student-profile-hero"><BadgeMark badge={data.badge} size="profile" />
        <div><h3>{badgeName(data.badge)}</h3>{next && analytics && <><ProgressIndicator label={'Sonraki · ' + next.label}
          value={data.physical ?? 0} total={next.threshold} /><p>{analytics.rateProgress} paket kaldı</p></>}</div>
      </div>
      <dl className="student-facts">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {analytics && <p className="supporting-text">{analytics.rfm?
        'RFM '+analytics.rfm.code+' · '+segments[analytics.rfm.segment]+' · '+analytics.rfm.score+' puan · '+day(analytics.rfm.asOf):
        'Seçili dönemde puanlanabilir ücretli teslim yok.'}</p>}
      {analytics && <dl className="student-facts student-profile-values">
        {[['Ücretli teslim', data.paidCount], ['Askıda fiziksel teslim', analytics.suspended], ['Toplam fiziksel teslim', data.physical],
          ['Toplam harcama', cash(analytics.gross)], ['Ortalama ücretli işlem', cash(analytics.average)]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>}
    </> },
    { id: 'orders', label: 'İşlemler', content: <>
      {analytics && <><h3>Ücretli fiziksel paket tercihi</h3><dl className="student-facts">
        {analytics.preferences.map(item => <div key={item.key}><dt>{item.name}</dt><dd>{item.count}</dd></div>)}</dl></>}
      {!analytics && <p className="supporting-text">Yalnız yetkili vakalarla ilişkili rezervasyonlar.</p>}
      {data.reservations.length ? <ul className="student-history">{data.reservations.map(row =>
        <li key={row.id}><strong>{row.packages.join(' · ') || 'Rezervasyon'}</strong><span>{day(row.date)} · {row.type === 'standard' ? 'Standart' : 'Askıda'} · {row.status}</span></li>)}</ul>
        : <EmptyState title="Rezervasyon bulunamadı" />}
    </> },
    { id: 'support', label: 'Destek', content: data.support.length ? <ul className="student-history">{data.support.map(row =>
      <li key={row.id}><strong>{row.label}</strong><span>{day(row.date)} · {row.status}</span></li>)}</ul>
      : <EmptyState title="Destek kaydı bulunamadı" /> },
  ]
  if (analytics) tabs.push(
    { id: 'badge', label: 'Rozet geçmişi', content: <ul className="student-history">{analytics.badgeHistory.map((row, index) =>
      <li key={row.badge + index}><strong>{badgeName(row.badge)}</strong><span>{day(row.date)} · {row.value} fiziksel paket</span></li>)}</ul> },
    { id: 'evidence', label: 'İzin ve etkinlik', content: <>
      <h3>İletişim izinleri</h3>
      {analytics.consents.length ? <dl className="student-facts">{analytics.consents.map(row =>
        <div key={row.channel}><dt>{row.channel}</dt><dd>{consent[row.state] ?? row.state}{row.date && ' · ' + day(row.date)}</dd></div>)}</dl>
        : <EmptyState title="İletişim izni kaydı yok" />}
      <h3>Kaynak etkinlikleri</h3>
      {analytics.activity.length ? <ul className="student-history">{analytics.activity.map((row, i) =>
        <li key={row.date + i}><span>{({ registration: 'Kayıt', verification: 'Doğrulama', login: 'Giriş', app_open: 'Uygulama açılışı' } as Record<string,string>)[row.kind] ?? row.kind}</span><span>{day(row.date)}</span></li>)}</ul>
        : <EmptyState title="Etkinlik kaydı yok" />}
    </> },
  )
  return <>
    <AccessibleTabs label="Öğrenci 360° bölümleri" tabs={tabs} activeId={tab} onChange={setTab} />
    {data.editVersion !== undefined && <section className="student-actions" aria-label="Profil yönetimi">
      <h3>Profil yönetimi</h3>
      {sourceMode!=='supabase'&&data.account === 'active' && <button className="button button-secondary" type="button" disabled={pending}
        onClick={() => setEditing(value => !value)}>Adı düzenle</button>}
      {(data.account === 'active' || sourceMode!=='supabase'&&data.account === 'archived') && <button className="button button-secondary" type="button"
        disabled={pending} onClick={() => setConfirm(data.account === 'active' ? 'archive' : 'restore')}>
        {data.account === 'active' ? 'Arşivle' : 'Arşivden çıkar'}</button>}
      {editing && <form className="student-list-filters" onSubmit={event => { event.preventDefault(); void save('rename') }}>
        <label>Öğrenci adı<input value={name} required minLength={2} maxLength={80} disabled={pending}
          onChange={event => setName(event.target.value)} /></label>
        <button className="button" type="submit" disabled={pending || name.trim() === data.name}>Kaydet</button>
      </form>}
      {pending && <p role="status">Kaydediliyor…</p>}
      {message && <p role="alert">{message}</p>}
      <ConfirmDialog title={confirm === 'restore' ? 'Arşivden çıkar' : 'Öğrenciyi arşivle'}
        message={confirm === 'restore' ? 'Profil yeniden aktif olsun mu?' : 'Öğrencinin işlem geçmişi korunur.'}
        confirmLabel={confirm === 'restore' ? 'Arşivden çıkar' : 'Arşivle'} open={Boolean(confirm)}
        onClose={() => setConfirm(undefined)} onConfirm={() => { if (confirm) void save(confirm) }} />
    </section>}
  </>
}
