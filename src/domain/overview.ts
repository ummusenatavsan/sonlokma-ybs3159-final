export const overviewPresets = {
  all: 'Tüm dönem', week: 'Son 7 gün', month: 'Son 30 gün',
  current: 'Bu ay', previous: 'Önceki ay', custom: 'Özel tarih aralığı',
} as const

export type OverviewPreset = keyof typeof overviewPresets
export type Metric = {
  id: string; label: string; unit: 'number' | 'money' | 'percent'
  value: number | null; previous: number | null; note?: string; detail?: PlotRow[]
}
export type PlotRow = {
  label: string; values: (number | null)[]; key?: string
  from?: string; to?: string
  previousFrom?: string; previousTo?: string
}
export type OverviewChartId = 'G01' | 'G02' | 'G03' | 'G04' | 'G05' | 'G19' | 'G20'
export type OverviewChart = {
  id: OverviewChartId; series: string[]; rows: PlotRow[]
  note?: string; detail?: PlotRow[]; partial?: boolean
  state: 'ready' | 'empty' | 'unavailable'
}
export type OverviewPayload = {
  source?: 'synthetic' | 'connected' | 'presentation'
  analysisAsOf: string
  coverageStart: string
  range: { from: string; to: string; partial: boolean }
  comparison: { from: string; to: string } | null
  scope: string
  category: string | null
  metrics: Metric[]
  charts: OverviewChart[]
}
