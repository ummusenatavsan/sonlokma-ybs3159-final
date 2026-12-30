import { CalendarDays } from 'lucide-react'
import { overviewPresets, type OverviewPreset } from '../../domain/overview'

export type DateDraft = { from: string; to: string }
export function PeriodSelector({ value, onChange }: { value: OverviewPreset; onChange: (preset: OverviewPreset) => void }) {
  return <label className="overview-period"><CalendarDays size={17} aria-hidden="true" /><span className="sr-only">Dönem</span>
    <select value={value} onChange={event => onChange(event.target.value as OverviewPreset)}>
      {Object.entries(overviewPresets).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  </label>
}

export function PeriodDates({ draft, onChange, onApply, min = '2026-01-01', max }: {
  draft: DateDraft; onChange: (draft: DateDraft) => void; onApply: () => void; min?: string; max?: string
}) {
  return <form className="overview-custom" onSubmit={event => { event.preventDefault(); onApply() }}>
    <label>Başlangıç<input type="date" value={draft.from} min={min} max={draft.to || max} required
      onChange={event => onChange({ ...draft, from: event.target.value })} /></label>
    <label>Bitiş<input type="date" value={draft.to} min={draft.from || min} max={max} required
      onChange={event => onChange({ ...draft, to: event.target.value })} /></label>
    <button className="button" type="submit">Uygula</button>
  </form>
}
