import type { PlotRow } from '../../domain/overview'

const decimal = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })
const lira = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })
export const formatMeasure = (value: number | null, unit: string) => value === null ? '—' :
  unit === 'money' ? lira.format(value / 100) : unit === 'percent' ? '%' + decimal.format(value) : decimal.format(value)

export function OverviewTable({ rows, series, money = false, name }: {
  rows: PlotRow[]; series: string[]; money?: boolean; name: string
}) {
  return <div className="overview-table-scroll">
    <table className="overview-table">
      <caption className="sr-only">{name}</caption>
      <thead><tr><th scope="col">Kırılım</th>{series.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={row.label + index}><th scope="row">{row.label}</th>
        {row.values.map((value, column) => <td key={column}>{value === null ? 'Gözlenmedi' : formatMeasure(value, money ? 'money' : 'number')}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
