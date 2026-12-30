import type { Rfm } from './analytics'
export const badges = [
  { id: 'yeni-kurtarici', label: 'Yeni Kurtarıcı', threshold: 0, range: '0–2' },
  { id: 'bilincli-tuketici', label: 'Bilinçli Tüketici', threshold: 3, range: '3–7' },
  { id: 'dayanisma-dostu', label: 'Dayanışma Dostu', threshold: 8, range: '8–14' },
  { id: 'sonlokma-elcisi', label: 'SonLokma Elçisi', threshold: 15, range: '15+' },
] as const
export type Badge = typeof badges[number]['id']
export const lifeLabels = { recent: 'Yakın zamanda aldı', risk: 'Pasifleşme riski', passive: 'Pasif müşteri', never: 'Ücretli teslimi yok' } as const
export type Life = keyof typeof lifeLabels
export const verificationLabels = { verified:'Doğrulanmış', pending:'Bekliyor', rejected:'Reddedildi',
  resubmit_required:'Yeniden başvuru gerekli', not_submitted:'Başvuru yok', unknown:'Bilinmiyor' } as const
export type Verification = keyof typeof verificationLabels

export const badgeFor = (physical: number) => badges[physical >= 15 ? 3 : physical >= 8 ? 2 : physical >= 3 ? 1 : 0]
export const lifeFor = (days: number | null): Life => days === null ? 'never' : days >= 60 ? 'passive' : days >= 45 ? 'risk' : 'recent'

export type StudentGroup = { key: string; name: string; count: number }
export type StudentMetric = { key: string; label: string; value: number | null; percent?: boolean; period?: boolean }
export type StudentOverview = {
  start: string; end: string; partial: boolean; scope: string; total: number
  metrics: StudentMetric[]; badges: StudentGroup[]; lifecycle: StudentGroup[]
  matrix: { categories: string[]; rows: { key: Life; name: string; counts: number[] }[] }
}
export type StudentRow = {
  id: string; code?: string; name: string; badge: Badge; verification: Verification; origin?:'website_prototype'
  life?: Life; paidCount?: number; physical?: number; lastPaid?: string | null
}
export type StudentList = { total: number; page: number; pageSize: number; rows: StudentRow[] }
export type StudentProfile = StudentRow & {
  createdAt: string; account: string; editVersion?: number; verifiedAt: string | null; verifiedObservedAt: string | null
  reservations: { id: string; date: string; status: string; type: string; packages: string[] }[]
  support: { id: string; date: string; label: string; status: string }[]
  privateAnalytics?: {
    rfm?:Rfm|null
    gross: number; average: number | null; suspended: number; rateProgress: number | null; nextBadge: Badge | null
    preferences: StudentGroup[]; badgeHistory: { badge: Badge; value: number; date: string }[]
    consents: { channel: string; state: string; date: string | null }[]
    activity: { kind: string; date: string }[]
  }
}
