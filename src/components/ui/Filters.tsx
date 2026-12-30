import type { ReactNode } from 'react'

export function FilterBar({ children }: { children: ReactNode }) {
  return <fieldset className="filter-bar"><legend>Filtreler</legend>{children}</fieldset>
}

export type DateRange = { start: string; end: string }

export function DateRangeFilter({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  return <fieldset className="date-range">
    <legend>Tarih aralığı</legend>
    <label>Başlangıç<input type="date" value={value.start} max={value.end || undefined}
      onChange={(event) => onChange({ ...value, start: event.target.value })} /></label>
    <label>Bitiş<input type="date" value={value.end} min={value.start || undefined}
      onChange={(event) => onChange({ ...value, end: event.target.value })} /></label>
  </fieldset>
}
