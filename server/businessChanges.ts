import { resolve } from 'node:path'
import { demoJournal } from './demoJournal.ts'
import { demoDirectory, type Staff, type Tables } from './demoStaff.ts'

type Change = { businessId: string; staffId: string; action: 'rename' | 'archive' | 'restore'; at: string;
  name: string; archived: boolean; version: number }

export function createBusinessChanges(root: string, tables: Tables, now: () => number) {
  const store = demoJournal<Change>(resolve(demoDirectory(root), 'business-changes.json'), entry => entry.businessId)
  const source = new Map(tables.businesses.map(row => [row.id, row]))
  function apply(staff: Staff, id: string, body: unknown) {
    if (staff.role !== 'ADMIN') return { status: 403, error: 'İşletme yönetim yetkisi gerekli.' }
    const business = source.get(id)
    if (!business) return { status: 404, error: 'İşletme bulunamadı.' }
    if (!body || typeof body !== 'object') return { status: 400, error: 'İşlem bilgilerini kontrol edin.' }
    const input = body as Record<string, unknown>
    const action = input.action
    if (action !== 'rename' && action !== 'archive' && action !== 'restore') return { status: 400, error: 'İşlem tanınmadı.' }
    const prior = store.get(id)
    const version = prior?.version ?? 0
    if (input.version !== version) return { status: 409, error: 'Profil değişti. Güncel profili yeniden açın.' }
    let name = prior?.name ?? String(business.name)
    let archived = prior?.archived ?? (business.partnership_status === 'archived')
    if (action === 'rename') {
      if (archived) return { status: 409, error: 'Profili düzenlemek için önce arşivden çıkarın.' }
      const candidate = typeof input.name === 'string' ? input.name.normalize('NFC').trim().replace(/ +/g, ' ') : ''
      if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&’'()/-]{1,99}$/u.test(candidate) || candidate === name) {
        return { status: 400, error: 'Farklı ve geçerli bir işletme adı girin (2–100 karakter).' }
      }
      name = candidate
    } else if (action === 'archive' && !archived) archived = true
    else if (action === 'restore' && prior?.archived) archived = false
    else return { status: 409, error: 'Bu durum geçişi geçersiz.' }
    store.append({ businessId: id, staffId: staff.id, action, at: new Date(now()).toISOString(), name, archived, version: version + 1 })
    return { status: 200 }
  }
  return { get: store.get, apply }
}
