import { useState } from 'react'
import { ChartCard } from '../components/charts/ChartCard'
import { ChartDrillPath } from '../components/charts/ChartDrillPath'
import { type ChartId, type ChartSelection, selectionForChart, toggleChartSelection } from '../components/charts/chartDefinitions'
import { AccessibleTabs } from '../components/ui/AccessibleTabs'
import { DataTable } from '../components/ui/DataTable'
import { BadgeImage, PageHeader, ProgressIndicator, StatusIndicator } from '../components/ui/Feedback'
import { DateRangeFilter, FilterBar, type DateRange } from '../components/ui/Filters'
import { KPICard } from '../components/ui/KPICard'
import { ConfirmDialog, DetailDrawer } from '../components/ui/Modal'
import { Tooltip } from '../components/ui/Tooltip'
import { Wallet } from 'lucide-react'
import { badgeAssets } from '../data/badgeAssets'
import productImage from '../../assets/image/urunler/01-artisan-ekmek-paketi.webp'

const samples = [
  { id: 'a', label: 'Örnek A', value: 0 },
  { id: 'b', label: 'Örnek B', value: 2 },
]
const columns = [
  { id: 'sample', label: 'Örnek', cell: (row: typeof samples[number]) => row.label },
  { id: 'value', label: 'Değer', cell: (row: typeof samples[number]) => row.value },
]

export function DesignPreview() {
  const [selection, setSelection] = useState<ChartSelection | null>(null)
  const [activeTab, setActiveTab] = useState('charts')
  const [range, setRange] = useState<DateRange>({ start: '', end: '' })
  const [dialog, setDialog] = useState<'details' | 'confirm' | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState(true)
  const [drilled, setDrilled] = useState(false)
  function previewChart(id: ChartId) {
    const filtered = selectionForChart(id, selection)
    const rows = filtered ? samples.filter(sample => sample.id === filtered.value) : samples
    return <ChartCard key={id} id={id} state={{
      kind: 'ready',
      plot: <div className="fixture-marks">{rows.map(row => <Tooltip key={row.id}
        label={row.label + ' · ' + row.value}
        selected={selection?.source === id && selection.value === row.id}
        onSelect={() => setSelection(current => toggleChartSelection(current, {
          source: id, dimension: 'period', value: row.id, label: row.label,
        }))}>{row.label}</Tooltip>)}</div>,
      table: <DataTable caption="Tasarım örnekleri" columns={columns} rows={rows} rowKey={row => row.id} />,
    }} details={{ open: () => { setDrilled(false); setDialog('details') } }} />
  }

  return <main className="fixture-shell">
    <PageHeader title="Tasarım önizlemesi" actions={<StatusIndicator tone="warning" label="Test fixture" />} />
    <AccessibleTabs label="Önizleme alanları" activeId={activeTab} onChange={setActiveTab} tabs={[
      { id: 'charts', label: 'Grafikler', content: <>
        <FilterBar><DateRangeFilter value={range} onChange={setRange} /></FilterBar>
        <div className="fixture-controls">
          {selection && <button type="button" className="button button-secondary" onClick={() => setSelection(null)}>
            Seçimi kaldır · {selection.label}
          </button>}
          <button type="button" className="button button-secondary" onClick={() => setDialog('confirm')}>Onay penceresini aç</button>
          {confirmed && <span role="status">Örnek işlem onaylandı</span>}
        </div>
        <div className="bento-grid">{previewChart('G01')}{previewChart('G02')}</div>
        <div className="fixture-stack">
          <KPICard label="Gerçek sıfır örneği" value={0} icon={Wallet} />
          <ChartCard id="G03" state={error ? { kind: 'error', message: 'Örnek hata', retry: () => setError(false) } : { kind: 'empty' }} />
          <ChartCard id="G04" state={{ kind: 'loading' }} />
        </div>
      </> },
      { id: 'assets', label: 'Görseller', content: <div className="fixture-stack">
        <div className="fixture-badges">{Object.entries(badgeAssets).map(([id, badge]) =>
          <figure key={id}><BadgeImage {...badge} /><figcaption>{badge.name}</figcaption></figure>)}</div>
        <div className="fixture-badges">
          <BadgeImage {...badgeAssets['yeni-kurtarici']} size="table" />
          <BadgeImage {...badgeAssets['yeni-kurtarici']} size="profile" />
        </div>
        <img className="fixture-product" src={productImage} alt="Rustik Lokma paket görseli" />
        <ProgressIndicator label="Örnek rozet ilerlemesi" value={7} total={8} />
        <p>Çç Ğğ Iı İi Öö Şş Üü</p>
      </div> },
    ]} />
    <DetailDrawer title="Grafik ayrıntısı" open={dialog === 'details'} onClose={() => setDialog(null)}>
      <ChartDrillPath levels={[
        { id: 'summary', label: selection?.label ?? 'Tüm tasarım örnekleri' },
        ...(drilled ? [{ id: 'rows', label: 'Örnek kayıtlar' }] : []),
      ]} onBackTo={() => setDrilled(false)} />
      {drilled
        ? <DataTable caption="Örnek ayrıntı kayıtları" columns={columns}
            rows={selection ? samples.filter(row => row.id === selection.value) : samples} rowKey={row => row.id} />
        : <button type="button" className="button button-secondary" onClick={() => setDrilled(true)}>
            Örnek kayıtları aç
          </button>}
    </DetailDrawer>
    <ConfirmDialog title="Örnek onay" message="Bu işlem yalnız önizlemeyi etkiler." confirmLabel="Onayla"
      open={dialog === 'confirm'} onClose={() => setDialog(null)}
      onConfirm={() => { setConfirmed(true); setDialog(null) }} />
  </main>
}
