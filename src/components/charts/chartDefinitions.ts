export type ChartSpan = 'wide' | 'compact' | 'standard' | 'full'

export interface ChartDefinition {
  title: string
  unit: string
  dimensions: readonly string[]
  span: ChartSpan
}

export const chartDefinitions = {
  G01: { title: 'Finansal performans', unit: 'TRY', dimensions: ['period'], span: 'wide' },
  G02: { title: 'Yeni ve geri dönen öğrenciler', unit: 'Öğrenci', dimensions: ['period', 'segment'], span: 'compact' },
  G03: { title: 'Paket kategorilerine göre rezervasyon talebi', unit: 'Rezervasyon', dimensions: ['category'], span: 'standard' },
  G04: { title: 'Rezervasyon sonuç akışı', unit: 'Rezervasyon', dimensions: ['period', 'reservationStatus'], span: 'standard' },
  G05: { title: 'Askıda paket dayanışma akışı', unit: 'Paket', dimensions: ['fundingCohort', 'stage'], span: 'standard' },
  G06: { title: 'Rozet dağılımı', unit: 'Öğrenci', dimensions: ['badge'], span: 'wide' },
  G07: { title: 'Paket kategorisi tercihleri', unit: 'Paket', dimensions: ['category', 'reservationType'], span: 'compact' },
  G08: { title: 'İşletme performans karşılaştırması', unit: 'Yüzde · Paket', dimensions: ['business'], span: 'wide' },
  G09: { title: 'Gün ve saate göre rezervasyon talebi', unit: 'Rezervasyon', dimensions: ['bookingSlot'], span: 'wide' },
  G10: { title: 'Kampanya dönüşümü', unit: 'Öğrenci · Rezervasyon', dimensions: ['campaign', 'channel'], span: 'wide' },
  G11: { title: 'Önceliğe göre çözüm süresi', unit: 'Saat', dimensions: ['priority', 'category'], span: 'wide' },
  G12: { title: 'İşletmelere göre katkılar', unit: 'TRY', dimensions: ['business'], span: 'wide' },
  G13: { title: 'Gönüllü elde tutma', unit: 'Yüzde', dimensions: ['donorCohort'], span: 'compact' },
  G14: { title: 'RFM matrisi', unit: 'Öğrenci', dimensions: ['rfmCell'], span: 'wide' },
  G15: { title: 'Öğrenci kohortları', unit: 'Yüzde', dimensions: ['studentCohort'], span: 'compact' },
  G16: { title: 'Talep tahmini', unit: 'Rezervasyon', dimensions: ['period', 'category'], span: 'wide' },
  G17: { title: 'What-if senaryoları', unit: 'TRY', dimensions: ['scenario'], span: 'compact' },
  G18: { title: 'Çok boyutlu analiz', unit: 'Seçili ölçüm', dimensions: ['pivot'], span: 'full' },
  G19: { title: 'Kuyrukta öncelik dağılımı', unit: 'Talep', dimensions: ['priority'], span: 'wide' },
  G20: { title: 'İlişkili rezervasyon sonuçları', unit: 'Rezervasyon', dimensions: ['reservationStatus'], span: 'compact' },
  G21: { title: 'Öğrenci yaşam döngüsü', unit: 'Öğrenci · kesim anı', dimensions: ['life'], span: 'compact' },
  G22: { title: 'Operasyon karşılaştırması', unit: 'Rezervasyon · durum', dimensions: ['business', 'reservationStatus'], span: 'full' },
} as const satisfies Record<string, ChartDefinition>

export type ChartId = keyof typeof chartDefinitions

export type ChartSelection = { source: ChartId; dimension: string; value: string; label: string }

export function toggleChartSelection(current: ChartSelection | null, next: ChartSelection): ChartSelection | null {
  const { dimensions } = chartDefinitions[next.source] as ChartDefinition
  if (!dimensions.includes(next.dimension)) return current
  return current?.source === next.source && current.dimension === next.dimension && current.value === next.value ? null : next
}

export function selectionForChart(id: ChartId, selection: ChartSelection | null) {
  if (!selection || selection.source === id) return null
  const { dimensions } = chartDefinitions[id] as ChartDefinition
  return dimensions.includes(selection.dimension) ? selection : null
}
