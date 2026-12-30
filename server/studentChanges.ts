import { demoJournal } from './demoJournal.ts'
import { resolve } from 'node:path'
import { demoDirectory, type Staff, type Tables } from './demoStaff.ts'

type Change = { studentId: string; staffId: string; action: 'rename' | 'archive' | 'restore'; at: string;
  name: string; status: string; version: number }

export function createStudentChanges(root: string, tables: Tables, now: () => number) {
  const path = resolve(demoDirectory(root), 'student-changes.json')
  const journal = demoJournal<Change>(path, event => event.studentId)
  const source = new Map(tables.students.map(row => [String(row.id), row]))
  function apply(staff: Staff, id: string, body: unknown) {
    if (staff.role !== 'ADMIN') return { status: 403, error: 'Öğrenci düzenleme yetkisi gerekli.' }
    const row = source.get(id)
    if (!row) return { status: 404, error: 'Öğrenci bulunamadı.' }
    if (!body || typeof body !== 'object') return { status: 400, error: 'İşlem bilgilerini kontrol edin.' }
    const input = body as Record<string, unknown>
    const action = input.action
    if (action !== 'rename' && action !== 'archive' && action !== 'restore') return { status: 400, error: 'İşlem tanınmadı.' }
    const previous = journal.get(id)
    const version = previous?.version ?? 0
    if (input.version !== version) return { status: 409, error: 'Profil değişti. Güncel profili açıp tekrar deneyin.' }
    let status = previous?.status ?? String(row.account_status)
    let name = previous?.name ?? String(row.display_name)
    if (action === 'rename') {
      if (status === 'archived') return { status: 409, error: 'Arşivdeki profili düzenlemek için önce geri açın.' }
      const candidate = typeof input.name === 'string' ? input.name.normalize('NFC').trim().replace(/ +/g, ' ') : ''
      if (!/^[\p{L}][\p{L}\p{M} .’'-]{1,79}$/u.test(candidate) || candidate === name)
        return { status: 400, error: 'Farklı ve geçerli bir öğrenci adı girin (2–80 karakter).' }
      name = candidate
    } else if (action === 'archive' && status === 'active') status = 'archived'
    else if (action === 'restore' && previous?.action === 'archive' && status === 'archived') status = 'active'
    else return { status: 409, error: 'Bu hesap için istenen durum geçişi geçersiz.' }

    const event: Change = { studentId: id, staffId: staff.id, action, name, status, version: version + 1, at: new Date(now()).toISOString() }
    journal.append(event)
    return { status: 200 }
  }
  return { get: journal.get, apply }
}
