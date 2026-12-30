import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type SVGProps } from 'react'
import type { OverviewChart, PlotRow } from '../../domain/overview'

const numbers = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })
const compact = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 })
const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })
const resultLabels: Record<string, string> = { delivered: 'Teslim edildi', canceled: 'İptal edildi', no_show: 'Teslim alınmadı', reserved: 'Ayrılmış', unknown: 'Zamanı belirsiz' }
const display = (row: PlotRow) => resultLabels[row.key ?? ''] ?? row.label
const count = (row: PlotRow) => row.values[0] ?? 0
const percentage = (value: number, total: number) => numbers.format(total ? 100 * value / total : 0) + '%'
const shortDate = (day: string) => day.slice(8) + '.' + day.slice(5, 7) + '.' + day.slice(0, 4)
export const amount = (value: number | null, cash: boolean) =>
  value === null ? 'Gözlenmedi' : cash ? money.format(value / 100) : numbers.format(value)

type PointEvents = {
  'aria-label': string; 'aria-pressed': boolean; 'aria-describedby'?: string
  onMouseEnter: () => void; onMouseLeave: () => void; onFocus: () => void; onBlur: () => void; onClick: () => void
  onKeyDown: (event: KeyboardEvent) => void
}

type Props = { chart: OverviewChart; selection?: string | null; onSelect?: (row: PlotRow) => void; displayAs?:'bars'|'shares' }

export function OverviewVisuals({ chart, selection, onSelect,displayAs }: Props) {
  const tooltipId = useId()
  const [visible, setVisible] = useState<number[]>(() => chart.series.map((_, i) => i))
  const [active, setActive] = useState<number | null>(null)
  const [local, setLocal] = useState<number | null>(null)
  const [ratio, setRatio] = useState(false)
  const total = chart.rows.reduce((sum, row) => sum + count(row), 0)
  const peak = Math.max(1,...chart.rows.map(count))
  const time = chart.id === 'G01' || chart.id === 'G02'
  const cash = chart.id === 'G01'
  const stage = chart.id === 'G05'
  const base = stage ? count(chart.rows[0]) : total
  const ratioLabel = (row: PlotRow) => time ? '' : ' · ' + percentage(count(row), base)
  function label(row: PlotRow) {
    const period = row.from && row.to ? shortDate(row.from) + ' – ' + shortDate(row.to) : display(row)
    const previous = row.previousFrom && row.previousTo && visible.includes(2)
      ? ' · Önceki aralık ' + shortDate(row.previousFrom) + ' – ' + shortDate(row.previousTo) : ''
    return period + ' · ' + visible.map(i => chart.series[i] + ' ' + amount(row.values[i], cash)).join(' · ') + ratioLabel(row) + previous
  }
  function events(row: PlotRow, index: number): PointEvents {
    const choose = () => { setLocal(current => current === index ? null : index); onSelect?.(row) }
    return {
      'aria-label': label(row), 'aria-pressed': selection !== undefined ? Boolean(selection && selection === row.key) : local === index,
      'aria-describedby': active === index ? tooltipId : undefined,
      onMouseEnter: () => setActive(index), onMouseLeave: () => setActive(null),
      onFocus: () => setActive(index), onBlur: () => setActive(null), onClick: choose,
      onKeyDown: event => {
        if (event.key === 'Escape' && active !== null) { event.stopPropagation(); setActive(null); return }
        if (event.currentTarget instanceof SVGElement && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault(); choose()
        }
      },
    }
  }
  const styles = (index: number) => ({ '--viz-color': 'var(--viz-' + index % 5 + ')' }) as CSSProperties
  return <div className="overview-visual" data-viz={chart.id}>
    {time && <div className="viz-toolbar">
      <div className="viz-legend" aria-label="Grafik serileri">
        {chart.series.map((name, i) => <button key={name} type="button" style={styles(i)}
          aria-pressed={visible.includes(i)} aria-disabled={visible.length === 1 && visible.includes(i)}
          onClick={() => setVisible(current => current.includes(i) ? current.length > 1 ? current.filter(index => index !== i) : current : [...current, i].sort())}>
          <span aria-hidden="true" />{name}
        </button>)}
      </div>
      {!cash && <button type="button" className="viz-mode" aria-pressed={ratio} onClick={() => setRatio(value => !value)}>
        {ratio ? 'Oran %' : 'Adet'}
      </button>}
    </div>}
    <div className="viz-surface">
      {active !== null && chart.rows[active] && <p className="viz-tooltip" id={tooltipId} role="tooltip">{label(chart.rows[active])}</p>}
      {displayAs&&<div className="viz-comparison">
        {chart.rows.map((row,index)=><button key={row.label} type="button" {...events(row,index)}>
          <span>{row.label}</span>
          <strong>{displayAs==='shares'?percentage(count(row),total):numbers.format(count(row))}</strong>
          <span className="viz-comparison-track" aria-hidden="true">
            <span style={{width:percentageWidth(count(row),displayAs==='shares'?total:peak)}}/>
          </span>
        </button>)}
      </div>}
      {time && <Timeline chart={chart} visible={visible} ratio={ratio} events={events} />}
      {!displayAs && chart.id === 'G03' && <div className="viz-treemap" style={{ '--tree-first': total ? 100 * count(chart.rows[0]) / total + '%' : '50%' } as CSSProperties}>
        {chart.rows.slice(0, 1).map((row, i) => <button key={row.label} type="button" style={styles(i)} {...events(row, i)}>
          <span>{row.label}</span><strong>{numbers.format(count(row))}</strong><small>{percentage(count(row), total)}</small>
        </button>)}
        {chart.rows.length > 1 && <div className="viz-tree-stack" style={{ gridTemplateRows: chart.rows.slice(1).map(row => count(row) + 'fr').join(' ') }}>
          {chart.rows.slice(1).map((row, i) => <button key={row.label} type="button" style={styles(i + 1)} {...events(row, i + 1)}>
            <span>{row.label}</span><strong>{numbers.format(count(row))}</strong><small>{percentage(count(row), total)}</small>
          </button>)}
        </div>}
      </div>}
      {(chart.id === 'G04' || chart.id === 'G20') && <div className="viz-flow">
        <div className="viz-flow-root"><strong>{numbers.format(total)}</strong><span>Toplam rezervasyon</span></div>
        <Flow rows={chart.rows} total={total} events={events} styles={styles} />
      </div>}
      {stage && <div className="viz-stages">
        {chart.rows.map((row, index) => <button key={row.label} type="button" style={styles(index)} {...events(row, index)}>
          <span className="stage-index" aria-hidden="true">{index + 1}</span>
          <span>{row.label}</span><strong>{numbers.format(count(row))}</strong>
          <span className="stage-track" aria-hidden="true"><span style={{ width: percentageWidth(count(row), base) }} /></span>
        </button>)}
      </div>}
      {chart.id === 'G19' && <div className="viz-priorities">
        <svg viewBox="0 0 120 120" aria-label="Kuyruk önceliği halkası">
          <circle className="viz-ring-base" cx="60" cy="60" r="45" />
          {chart.rows.map((row, i) => {
            const arc = 100 * count(row) / total
            const offset = -100 * chart.rows.slice(0, i).reduce((sum, item) => sum + count(item), 0) / total
            return <circle key={row.label} className="viz-ring-segment" cx="60" cy="60" r="45" pathLength="100"
              strokeDasharray={arc + ' ' + (100 - arc)} strokeDashoffset={offset} transform="rotate(-90 60 60)"
              data-active={active === i || local === i} style={styles(i)} role="button" tabIndex={0} {...events(row, i)} />
          })}
          <text x="60" y="59" textAnchor="middle" className="ring-count">{numbers.format(total)}</text>
          <text x="60" y="75" textAnchor="middle" className="ring-label">Açık talep</text>
        </svg>
        <div className="viz-priority-legend">{chart.rows.map((row, i) =>
          <button key={row.label} type="button" style={styles(i)} {...events(row, i)}>
            <span className="viz-key" aria-hidden="true" /><span>{row.label}</span><strong>{numbers.format(count(row))}</strong><small>{percentage(count(row), total)}</small>
          </button>)}</div>
      </div>}
    </div>
  </div>
}

const percentageWidth = (value: number, total: number) => (total ? value / total * 100 : 0) + '%'

function Timeline({ chart, visible, ratio, events }: {
  chart: OverviewChart; visible: number[]; ratio: boolean; events: (row: PlotRow, index: number) => PointEvents
}) {
  const host = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(380)
  useEffect(() => {
    if (!host.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(210, entry.contentRect.width)))
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])
  const cash = chart.id === 'G01'
  const height = 184, top = 12, bottom = 152
  const left = cash ? 72 : 40
  const inner = width - left - 15
  const step = inner / chart.rows.length
  const x = (i: number) => left + step * (i + .5)
  const rawMax = Math.max(1, ...chart.rows.map(row => cash
    ? Math.max(...visible.map(i => row.values[i] ?? 0))
    : visible.reduce((sum, i) => sum + (row.values[i] ?? 0), 0)))
  const three = rawMax / 3
  const power = 10 ** Math.floor(Math.log10(three))
  const tick = cash
    ? ([1, 2, 2.5, 5, 10].find(value => value * power >= three) ?? 10) * power
    : Math.max(1, Math.ceil(three))
  const maximum = ratio ? 100 : tick * 3
  const y = (value: number) => bottom - value / maximum * (bottom - top)
  const tickLabel = (value: number) => cash ? (value >= 100_000 ? numbers.format(value / 100_000) + ' bin TL' : compact.format(value / 100) + ' TL') : ratio ? value + '%' : numbers.format(value)
  const labelInterval = Math.ceil(chart.rows.length / Math.max(3, Math.floor(inner / 46)))
  const axisTicks = ratio ? [0, 25, 50, 75, 100] : [0, tick, tick * 2, maximum]

  return <div className="viz-timeline" ref={host}>
    <svg viewBox={'0 0 ' + width + ' ' + height} height={height} aria-label={cash ? 'Hacim alanı ve komisyon çizgisi' : 'Yığılmış öğrenci sütunları'}>
      {axisTicks.map(value => <g key={value} aria-hidden="true">
        <line x1={left} x2={width - 7} y1={y(value)} y2={y(value)} className="viz-gridline" />
        <text x={left - 8} y={y(value) + 4} textAnchor="end">{tickLabel(value)}</text>
      </g>)}
      {cash && visible.map(i => {
        const path = chart.rows.map((row, j) => row.values[i] === null ? null : [x(j), y(row.values[i]!)] as const)
        const segments: Array<Array<readonly [number, number]>> = []
        let segment: Array<readonly [number, number]> = []
        for (const point of path) {
          if (point) segment.push(point)
          else if (segment.length) { segments.push(segment); segment = [] }
        }
        if (segment.length) segments.push(segment)
        return <g key={i} data-series={i} aria-hidden="true">{segments.map((points, j) => {
          const line = 'M ' + points.map(point => point.join(' ')).join(' L ')
          const first = points[0][0], last = points[points.length - 1][0]
          return <g key={j}>
            {i === 0 && <path className="viz-area" d={line + ' L ' + last + ' ' + bottom + ' L ' + first + ' ' + bottom + ' Z'} />}
            <path className="viz-line" d={line} />
          </g>
        })}</g>
      })}
      {chart.rows.map((row, j) => {
        let stack = 0
        const rowTotal = row.values.reduce<number>((sum, value) => sum + (value ?? 0), 0)
        const labelPosition = x(j)
        const showLabel = j === chart.rows.length - 1 || (j % labelInterval === 0 && j < chart.rows.length - labelInterval)
        const behavior: SVGProps<SVGGElement> = events(row, j)
        return <g key={row.key ?? j} role="button" tabIndex={0} className="viz-point" {...behavior}>
          <rect className="viz-hit" x={x(j) - step / 2 + 1} y="2" width={Math.max(1, step - 2)} height={bottom + 2} rx="4" />
          {visible.map(i => {
            const raw = row.values[i]
            if (raw === null) return null
            if (cash) return <circle key={i} data-series={i} cx={x(j)} cy={y(raw)} r="3.2" className="viz-dot" />
            const value = ratio ? rowTotal ? raw / rowTotal * 100 : 0 : raw
            const base = y(stack); stack += value
            const bar = Math.min(step * .66, 34)
            return <rect key={i} data-series={i} x={x(j) - bar / 2} y={y(stack)} width={bar} height={Math.max(0, base - y(stack))} rx="1.5" className="viz-column" />
          })}
          {showLabel && <text x={labelPosition} y="174" textAnchor="middle">{row.label}</text>}
        </g>
      })}
    </svg>
  </div>
}

function Flow({ rows, total, events, styles }: {
  rows: PlotRow[]; total: number; events: (row: PlotRow, index: number) => PointEvents; styles: (index: number) => CSSProperties
}) {
  const height = rows.length * 42
  const max = Math.max(1, ...rows.map(count))
  const volume = Math.min(height * .72, 33 * total / max)
  let source = (height - volume) / 2
  return <div className="viz-flow-grid" style={{ '--flow-rows': rows.length } as CSSProperties}>
    <svg viewBox={'0 0 120 ' + height} preserveAspectRatio="none" aria-hidden="true">
      {rows.map((row, i) => {
        const thick = total ? volume * count(row) / total : 0
        const target = (i + .5) * 42 - thick / 2
        const start = source; source += thick
        return <path key={row.label} d={`M 0 ${start} C 54 ${start}, 65 ${target}, 120 ${target} L 120 ${target + thick} C 65 ${target + thick}, 54 ${start + thick}, 0 ${start + thick} Z`}
          style={styles(i)} />
      })}
    </svg>
    <div className="viz-flow-labels">{rows.map((row, i) =>
      <button key={row.label} type="button" style={styles(i)} {...events(row, i)}>
        <span>{display(row)}</span><strong>{numbers.format(count(row))}</strong>
      </button>)}</div>
  </div>
}
