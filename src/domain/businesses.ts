export const businessBadges = ['ogrenci-dostu','guvenilir-esnaf','sifir-atik-elcisi'] as const
export type BusinessBadge = typeof businessBadges[number]
export const businessBadgeNames: Record<BusinessBadge,string> = {
  'ogrenci-dostu': 'Öğrenci Dostu', 'guvenilir-esnaf': 'Güvenilir Esnaf', 'sifir-atik-elcisi': 'Sıfır Atık Elçisi',
}
export const resultNames = { delivered: 'Teslim', canceled: 'İptal', no_show: 'Gelmedi', reserved: 'Ayrılmış', unknown: 'Zaman belirsiz' } as const
export type Result = keyof typeof resultNames
export type Outcomes = Record<Result, number>
export type BusinessPoint = {
  id: string; code: string | null; name: string; badge: BusinessBadge; rating: number | null
  trust?: number; results: Outcomes; reservations: number; physical: number; success: number | null; bubble: number
}
export type BusinessOverview = {
  from: string; to: string; partial: boolean; scope: string; bubbleUnit: string; categories: string[];
  metrics: { label: string; value: number | null; unit?: 'money' | 'percent' }[];
  rows: BusinessPoint[]; badges: { badge: BusinessBadge; count: number }[];
}
export type BusinessList = { rows: BusinessPoint[]; page: number; pageSize: number; total: number }
export type TrustMove = { date: string; category: string; before: number; after: number; delta: number; compensation: number | null }
export type BusinessProfile = {
  point: BusinessPoint; from: string; to: string; partnership: string; catalogBadge: BusinessBadge | null
  catalogSource: string | null; address?: string | null; phone?: string | null; editVersion?: number
  windows?: { measured: number; onTime: number; unknown: number }
  standard: number; suspended: number
  packages: { name: string; category: string; image: string; contents: string[]; price: number | null; reservations: number; physical: number }[]
  reservations?: { id: string; date: string; kind: string; result: Result }[]
  complaints?: { id: string; date: string; category: string; status: string; compensation: number | null }[]
  webReviews?: { positive:number;neutral:number;negative:number }
  trust?: { baseline: number; current: number; moves: TrustMove[]; reasons: string[]; badgeHistory: { date: string | null; badge: BusinessBadge }[] }
  finance?: { gross: number; commission: number; share: number; contributions: number; transferred: number | null }
}
