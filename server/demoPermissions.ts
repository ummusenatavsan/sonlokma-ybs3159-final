import type { StaffRole } from '../src/domain/staffRoles.ts'
import type { Staff, Tables, Row } from './demoStaff.ts'

const permissions = {
  '/': { ADMIN: 'rx', MARKETING: 'rx', SUPPORT: 'r' },
  '/ogrenciler': { ADMIN: 'rcuexp', MARKETING: 'rx', SUPPORT: 'ru' },
  '/isletmeler': { ADMIN: 'rcuexp', MARKETING: 'rx', SUPPORT: 'ru' },
  '/rezervasyonlar': { ADMIN: 'rcuxp', MARKETING: 'rx', SUPPORT: 'rcu' },
  '/pazarlama': { ADMIN: 'rcuexp', MARKETING: 'rcuex' },
  '/musteri-hizmetleri': { ADMIN: 'rcuexp', SUPPORT: 'rcu' },
  '/askida-paket': { ADMIN: 'rcuxp', MARKETING: 'rx', SUPPORT: 'rcu' },
  '/analitik': { ADMIN: 'rcuexp', MARKETING: 'rcuex', SUPPORT: 'r' },
} satisfies Record<string, Partial<Record<StaffRole, string>>>

const actions = { read: 'r', create: 'c', update: 'u', archive: 'e', export: 'x', approve: 'p' }

export function permits(role: StaffRole, path: string, action: string): boolean {
  const grants: Record<string, Partial<Record<StaffRole, string>>> = permissions
  if (!Object.hasOwn(grants, path) || !Object.hasOwn(actions, action)) return false
  return grants[path][role]?.includes(actions[action as keyof typeof actions]) ?? false
}

export const allowedPaths = (role: StaffRole) => Object.keys(permissions).filter(path => permits(role, path, 'read'))

const records = {
  student: { table: 'students', path: '/ogrenciler', link: 'student_id', fields: ['id', 'display_name', 'account_status'] },
  business: { table: 'businesses', path: '/isletmeler', link: 'business_id', fields: ['id', 'name', 'partnership_status'] },
  reservation: { table: 'reservations', path: '/rezervasyonlar', link: 'reservation_id', fields: ['id', 'kind', 'current_status', 'booked_at'] },
  ticket: { table: 'support_tickets', path: '/musteri-hizmetleri', link: 'id', fields: ['id', 'category', 'priority', 'current_status', 'opened_at'] },
  finance: { table: 'payment_records', path: '/analitik', fields: ['id', 'amount_kurus', 'status', 'occurred_at'] },
} as const

export function readRecord(tables: Tables, staff: Staff, resource: string, id: string): Row | undefined {
  if (!Object.hasOwn(records, resource)) return
  const contract = records[resource as keyof typeof records]
  if (!permits(staff.role, contract.path, 'read') || staff.role === 'MARKETING') return
  if (staff.role === 'SUPPORT') {
    if (!('link' in contract)) return
    const queue = new Set(tables.support_assignments.filter(row =>
      row.staff_id === staff.id && !row.ended_at && !row.unassigned_at).map(row => row.ticket_id))
    if (!tables.support_tickets.some(row => queue.has(row.id) && row[contract.link] === id)) return
  }
  const row = tables[contract.table].find(record => record.id === id)
  if (row) return Object.fromEntries(contract.fields.map(field => [field, row[field]]))
}

