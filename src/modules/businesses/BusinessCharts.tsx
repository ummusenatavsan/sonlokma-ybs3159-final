import { useState } from 'react'
import { BadgeImage } from '../../components/ui/Feedback'
import { badgeAssets } from '../../data/badgeAssets'
import { businessBadgeNames, resultNames, type BusinessBadge, type BusinessPoint, type Result, type TrustMove } from '../../domain/businesses'

const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })
const short = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })
export const measure = (value: number | null, unit?: 'money' | 'percent') => value === null ? 'Ölçüm yok' :
  unit === 'money' ? money.format(value / 100) : (unit === 'percent' ? '%' : '') + decimal.format(value)
export const businessDate = (value: string) => new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul',
}).format(new Date(value.length === 10 ? value + 'T12:00:00+03:00' : value))
export function BusinessBadgeMark({ code, size = 'table' }: { code: BusinessBadge; size?: 'table' | 'card' | 'profile' }) {
  const { src, name } = badgeAssets[code]
  return <BadgeImage src={src} name={name} size={size} />
}
const countFinal = (row: BusinessPoint) => row.results.delivered + row.results.no_show + row.results.canceled
const bubbleLabel = (point: BusinessPoint, cash: boolean) => point.name + ' · ' + businessBadgeNames[point.badge] + ' · ' +
  measure(point.physical) + ' fiziksel paket · ' + measure(point.success,'percent') + ' teslim başarısı · ' +
  point.results.delivered + '/' + countFinal(point) + ' sonuçlanan · ' + measure(point.bubble, cash ? 'money' : undefined) + (cash ? ' standart hacim' : ' rezervasyon')

export function BusinessBubble({ rows, cash, selected, onSelect }: {
  rows: BusinessPoint[]; cash: boolean; selected?: string; onSelect: (id: string) => void
}) {
  const [focus, setFocus] = useState<string>()
  const [fullScale, setFullScale] = useState(false)
  const current = rows.find(row => row.id === (focus ?? selected))
  if (!rows.length) return <p className="supporting-text">Bu filtrelerle işletme bulunamadı.</p>
  const peakX = Math.max(...rows.map(row => row.physical))
  const lowX = fullScale ? 0 : Math.max(0, Math.floor(Math.min(...rows.map(row => row.physical)) / 20) * 20 - 20)
  const maxX = Math.max(lowX + 20, (Math.ceil(peakX / 20) + (fullScale ? 0 : 1)) * 20)
  const rates = rows.flatMap(row => row.success === null ? [] : [row.success])
  const lowY = fullScale || !rates.length ? 0 : Math.max(0, Math.floor(Math.min(...rates) / 10) * 10 - 10)
  const maxVolume = Math.max(1, ...rows.map(row => row.bubble))
  const sorted = [...rows].sort((a,b) => Number(a.id === selected) - Number(b.id === selected) || b.bubble - a.bubble)
  const x = (value: number) => 66 + 455 * (value - lowX) / (maxX - lowX)
  const y = (value: number) => 166 - (value - lowY) / (100 - lowY) * 136
  return <div className="business-bubble">
    <div className="biz-axis-header"><span>Teslim başarısı (%)</span><span>Balon alanı · {cash ? 'standart teslim hacmi' : 'rezervasyon adedi'}</span>
      <button className="biz-mode" aria-pressed={fullScale} type="button" onClick={() => setFullScale(value => !value)}>
        {fullScale ? 'Tam ölçek' : 'Yakın görünüm'}</button></div>
    <svg viewBox="0 0 552 222" aria-label="İşletme performans balon grafiği">
      {[0,.25,.5,.75,1].map(part => lowY + (100 - lowY) * part).map(value => <g key={value} aria-hidden="true">
        <line x1="66" x2="538" y1={y(value)} y2={y(value)} className="biz-gridline" />
        <text x="59" y={y(value)+4} textAnchor="end">{decimal.format(value)}%</text>
      </g>)}
      {[0,.25,.5,.75,1].map(part => <g key={part} aria-hidden="true">
        <line x1={x(lowX+(maxX-lowX)*part)} x2={x(lowX+(maxX-lowX)*part)} y1="22" y2="166" className="biz-gridline" />
        <text x={x(lowX+(maxX-lowX)*part)} y="211" textAnchor="middle">{decimal.format(lowX+(maxX-lowX)*part)}</text>
      </g>)}
      {rows.some(row => row.success === null) && <text x="59" y="190" textAnchor="end">N/A</text>}
      {sorted.map(point => {
        const cx = x(point.physical), cy = point.success === null ? 186 : y(point.success)
        const radius = Math.sqrt(point.bubble / maxVolume) * 17
        return <g className="biz-point" key={point.id} data-badge={point.badge} role="button" tabIndex={0}
          aria-label={bubbleLabel(point,cash)} aria-pressed={selected === point.id}
          onMouseEnter={() => setFocus(point.id)} onMouseLeave={() => setFocus(undefined)}
          onFocus={() => setFocus(point.id)} onBlur={() => setFocus(undefined)}
          onClick={() => onSelect(point.id)} onKeyDown={event => {
            if (event.key === 'Escape' && focus) { event.stopPropagation(); setFocus(undefined) }
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(point.id) }
          }}>
          <circle cx={cx} cy={cy} r={Math.max(7,radius)} className="biz-hit" />
          {radius > 0 ? <circle cx={cx} cy={cy} r={radius} className="biz-bubble-shape" /> :
            <path d={`M ${cx-3} ${cy} h 6 M ${cx} ${cy-3} v 6`} className="biz-zero" />}
        </g>
      })}
    </svg>
    <p className="biz-axis-caption">Teslim edilen fiziksel paket</p>
    <div className="biz-point-picker">
      {rows.map(row => <button key={row.id} type="button" aria-pressed={selected === row.id} aria-label={row.name + ' seç'}
        onFocus={() => setFocus(row.id)} onBlur={() => setFocus(undefined)}
        onMouseEnter={() => setFocus(row.id)} onMouseLeave={() => setFocus(undefined)}
        onClick={() => onSelect(row.id)}>{row.code ?? row.name}</button>)}
    </div>
    {current && <p className="biz-tip" role={focus ? 'tooltip' : undefined}>{bubbleLabel(current,cash)}</p>}
  </div>
}

export function OperationsGrid({ rows, selected, onSelect }: {
  rows: BusinessPoint[]; selected?: string; onSelect: (id: string) => void
}) {
  const [relative, setRelative] = useState(false)
  const keys = (Object.keys(resultNames) as Result[]).filter(key => key !== 'unknown' || rows.some(row => row.results.unknown))
  const max = Math.max(1, ...rows.flatMap(row => keys.map(key => row.results[key])))
  return <div className="biz-operations">
    <button type="button" className="biz-mode" aria-pressed={relative} onClick={() => setRelative(value => !value)}>
      {relative ? 'Oran · rezervasyon içi' : 'Adet · rezervasyon'}
    </button>
    <div className="biz-table-scroll"><table className="biz-table biz-heat">
      <caption className="sr-only">İşletme ve rezervasyon durumları</caption>
      <thead><tr><th scope="col">İşletme</th>{keys.map(key => <th scope="col" key={key}>{resultNames[key]}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.id} aria-current={row.id === selected ? 'true' : undefined}>
        <th scope="row"><button className="text-action" type="button" aria-label={row.name + ' sonuçlarını seç'}
          onClick={() => onSelect(row.id)}>{row.code ?? row.name}</button></th>
        {keys.map(key => {
          const value = relative ? rateCell(row.results[key],row.reservations) : row.results[key]
          const strength = relative ? (value ?? 0) : row.results[key] / max * 100
          return <td key={key} style={{ backgroundColor: 'color-mix(in srgb, var(--plum) ' + (strength * .23) + '%, var(--surface))' }}>
            {measure(value,relative ? 'percent' : undefined)}</td>
        })}
      </tr>)}</tbody>
    </table></div>
  </div>
}
const rateCell = (count: number,total: number) => total ? count * 100 / total : null

export function TrustChart({ baseline, moves }: { baseline: number; moves: TrustMove[] }) {
  const [selection, setSelection] = useState<number>()
  const item = selection === undefined ? undefined : moves[selection]
  const y = (value: number) => 146 - value * 1.21
  const x = (index: number) => 50 + 428 * (index + 1) / Math.max(1,moves.length)
  let path = 'M 50 ' + y(baseline)
  moves.forEach((move,index) => { path += ' H ' + x(index) + ' V ' + y(move.after) })
  if (!moves.length) path += ' H 478'
  return <div className="biz-trust-chart">
    <svg viewBox="0 0 500 182" aria-label="İşletme güven puanı basamak grafiği">
      {[0,25,50,75,100].map(value => <g key={value} aria-hidden="true">
        <line x1="50" x2="478" y1={y(value)} y2={y(value)} className="biz-gridline" />
        <text x="43" y={y(value)+4} textAnchor="end">{value}</text>
      </g>)}
      <path d={path} className="biz-trust-path" />
      <circle cx="50" cy={y(baseline)} r="4" className="biz-trust-dot" />
      <text x="50" y="169" textAnchor="middle">Başlangıç</text>
      {moves.map((move,index) => <g key={move.date+index} role="button" tabIndex={0} className="biz-point"
        aria-label={businessDate(move.date) + ' · ' + move.category + ' · ' + move.before + ' → ' + move.after}
        aria-pressed={selection === index} onFocus={() => setSelection(index)} onMouseEnter={() => setSelection(index)}
        onClick={() => setSelection(index)} onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelection(index) }
          if (event.key === 'Escape' && selection !== undefined) { event.stopPropagation(); setSelection(undefined) }
        }}>
        <circle cx={x(index)} cy={y(move.after)} r="9" className="biz-hit" />
        <circle cx={x(index)} cy={y(move.after)} r="4" className="biz-trust-dot" />
        {(index === moves.length - 1 || index % 2 === 0) && <text x={x(index)} y="169" textAnchor="middle">{short.format(new Date(move.date))}</text>}
      </g>)}
    </svg>
    {item ? <p className="biz-tip" role="tooltip">{businessDate(item.date)} · {item.category} · {item.before} → {item.after} ({item.delta})</p> :
      <p className="supporting-text">Kaynak başlangıç puanı {baseline}. Yatay eksen olay sırasıdır.</p>}
  </div>
}
