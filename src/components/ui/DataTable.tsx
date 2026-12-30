import type { Key, ReactNode } from 'react'
import { EmptyState } from './Feedback'

interface TableColumn<Row> {
  id: string
  label: string
  cell: (row: Row) => ReactNode
}

export function DataTable<Row>({ caption, columns, rows, rowKey }: {
  caption: string; columns: readonly TableColumn<Row>[]; rows: readonly Row[]; rowKey: (row: Row) => Key
}) {
  if (rows.length === 0) return <EmptyState title="Gösterilecek kayıt yok" />
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={caption}>
    <table>
      <caption>{caption}</caption>
      <thead><tr>{columns.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={rowKey(row)}>
        {columns.map(({ id, cell }) => <td key={id}>{cell(row)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
