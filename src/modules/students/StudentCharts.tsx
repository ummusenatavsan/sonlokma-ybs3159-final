import { useId, useState } from 'react'
import { BadgeImage } from '../../components/ui/Feedback'
import { badgeAssets } from '../../data/badgeAssets'
import { badges, type Badge, type Life, type StudentGroup, type StudentOverview } from '../../domain/students'

const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })
const share = (value: number, total: number) => '%' + nf.format(total ? 100 * value / total : 0)
export function BadgeMark({ badge, size = 'compact' }: { badge: Badge; size?: 'compact' | 'standard' | 'profile' }) {
  const { name, src } = badgeAssets[badge]
  return <BadgeImage src={src} name={name} size={size === 'compact' ? 'table' : size === 'standard' ? 'card' : 'profile'} />
}

export function StudentBadgeChart({ rows, selected, onSelect }: {
  rows: StudentGroup[]; selected?: Badge; onSelect: (badge: Badge) => void
}) {
  const id = useId()
  const [focus, setFocus] = useState<string>()
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const message = (row: StudentGroup) => row.name + ' · ' + nf.format(row.count) + ' öğrenci · ' + share(row.count, total) +
    ' · ' + badges.find(badge => badge.id === row.key)?.range + ' fiziksel teslim'
  const active = rows.find(row => row.key === focus)
  const choose = (row: StudentGroup) => onSelect(row.key as Badge)
  return <div className="student-badge-viz">
    {active && <p role="tooltip" id={id} className="student-tooltip">{message(active)}</p>}
    <svg viewBox="0 0 126 126" aria-label="Rozet halkası">
      <circle className="student-ring-track" cx="63" cy="63" r="47" />
      {rows.map((row, i) => {
        if (!row.count || !total) return null
        const size = 100 * row.count / total
        const offset = -100 * rows.slice(0, i).reduce((sum, item) => sum + item.count, 0) / total
        return <circle key={row.key} className="student-ring-segment" data-index={i}
          cx="63" cy="63" r="47" pathLength="100" strokeDasharray={size + ' ' + (100 - size)}
          strokeDashoffset={offset} transform="rotate(-90 63 63)" role="button" tabIndex={0}
          aria-label={message(row)} aria-pressed={selected === row.key} aria-describedby={focus === row.key ? id : undefined}
          onMouseEnter={() => setFocus(row.key)} onMouseLeave={() => setFocus(undefined)}
          onFocus={() => setFocus(row.key)} onBlur={() => setFocus(undefined)}
          onClick={() => choose(row)} onKeyDown={event => {
            if (event.key === 'Escape' && focus) { event.stopPropagation(); setFocus(undefined) }
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(row) }
          }} />
      })}
      <text x="63" y="64" textAnchor="middle" className="student-ring-total">{nf.format(total)}</text>
      <text x="63" y="81" textAnchor="middle" className="student-ring-caption">Öğrenci</text>
    </svg>
    <div className="student-badge-legend">
      {rows.map((row, i) => <button key={row.key} type="button" data-index={i} aria-pressed={selected === row.key}
        aria-label={message(row)} aria-describedby={focus === row.key ? id : undefined}
        onMouseEnter={() => setFocus(row.key)} onMouseLeave={() => setFocus(undefined)}
        onFocus={() => setFocus(row.key)} onBlur={() => setFocus(undefined)}
        onKeyDown={event => { if (event.key === 'Escape' && focus) { event.stopPropagation(); setFocus(undefined) } }}
        onClick={() => choose(row)}>
        <BadgeMark badge={row.key as Badge} /><span>{row.name}</span><strong>{nf.format(row.count)}</strong><small>{share(row.count, total)}</small>
      </button>)}
    </div>
  </div>
}

export function LifeChart({ rows, selected, onSelect }: {
  rows: StudentGroup[]; selected?: Life; onSelect: (life: Life) => void
}) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const labels: Record<string, string> = { recent: '0–44 gün', risk: '45–59 gün', passive: '60+ gün', never: 'Ücretli teslim yok' }
  const [active, setActive] = useState<string>()
  const id = useId()
  return <div className="student-life">
    {active && <p className="student-tooltip" role="tooltip" id={id}>{labels[active]} · {share(rows.find(row => row.key === active)?.count ?? 0, total)}</p>}
    {rows.map((row, i) => <button key={row.key} type="button" data-index={i} aria-pressed={selected === row.key}
      aria-describedby={active === row.key ? id : undefined} onClick={() => onSelect(row.key as Life)}
      onMouseEnter={() => setActive(row.key)} onMouseLeave={() => setActive(undefined)}
      onFocus={() => setActive(row.key)} onBlur={() => setActive(undefined)}
      onKeyDown={event => { if (event.key === 'Escape' && active) { event.stopPropagation(); setActive(undefined) } }}>
      <span>{row.name}<small>{labels[row.key]}</small></span><strong>{nf.format(row.count)}</strong>
      <span className="student-life-track" aria-hidden="true"><span style={{ width: (total ? row.count / total * 100 : 0) + '%' }} /></span>
    </button>)}
  </div>
}

export function PreferenceChart({ matrix, life, category, onSelect }: {
  matrix: StudentOverview['matrix']; life?: Life; category?: string; onSelect: (life: Life, category: string) => void
}) {
  const [ratio, setRatio] = useState(false)
  const high = Math.max(1, ...matrix.rows.flatMap(row => row.counts))
  return <div className="student-heat-scroll">
    <div className="student-heat-tools">
      <button className="biz-mode" aria-pressed={ratio} type="button" onClick={() => setRatio(value => !value)}>
        {ratio ? 'Segment içi oran' : 'Paket adedi'}</button>
      <span className="student-heat-key"><small>0</small><i aria-hidden="true" /><small>{ratio ? '%100' : nf.format(high)}</small></span>
    </div>
    <table className="student-heat">
    <caption className="sr-only">Yaşam döngüsüne göre ücretli fiziksel paket adedi</caption>
    <thead><tr><th scope="col">Segment</th>{matrix.categories.map(category => <th scope="col" key={category}>{category}</th>)}</tr></thead>
    <tbody>{matrix.rows.map(row => <tr key={row.key}><th scope="row">{row.name}</th>
      {row.counts.map((count, i) => {
        const column = matrix.categories[i]
        const total = row.counts.reduce((sum, value) => sum + value, 0)
        const intensity = ratio ? total ? count/total : 0 : count/high
        return <td key={column}><button type="button" aria-pressed={row.key === life && category === column}
          aria-label={row.name + ' · ' + column + ' · ' + nf.format(count) + ' ücretli fiziksel paket' + (ratio ? ' · ' + (total ? share(count,total) : 'Ölçüm yok') : '')}
          style={{ backgroundColor: count === 0 ? 'var(--surface-soft)' : 'color-mix(in srgb, var(--plum) ' + (10 + intensity * 39) + '%, var(--cream))' }}
          onClick={() => onSelect(row.key, column)}>{ratio ? total ? share(count,total) : '—' : nf.format(count)}</button></td>
      })}</tr>)}</tbody>
  </table></div>
}
