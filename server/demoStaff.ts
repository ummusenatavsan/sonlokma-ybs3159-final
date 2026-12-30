import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { staffRoleLabels, staffRoles, type StaffRole } from '../src/domain/staffRoles.ts'
import { demoAnalysisAsOf } from './overviewDates.ts'

export type Row = Record<string, string | number | boolean | null | undefined>
export type Tables = Record<string, Row[]>
export type Staff = { id: string; name: string; role: StaffRole; active: boolean }

export function labelStaff(profiles: Iterable<Staff>) {
  const counters = { ADMIN:0, MARKETING:0, SUPPORT:0 }
  const labels = new Map<string, Staff>()
  for(const profile of profiles){
    const ordinal=++counters[profile.role]
    const suffix=profile.role==='ADMIN'&&ordinal===1?'':' '+String(ordinal).padStart(2,'0')
    labels.set(profile.id,{...profile,name:staffRoleLabels[profile.role]+suffix})
  }
  return labels
}

type LocalCredential = { email: string; salt: string; digest: string; active?: boolean }
export const demoDirectory = (root: string) => resolve(root, '.demo-local')

export function loadDemoData(root: string) {
  const { tables, metadata } = JSON.parse(readFileSync(resolve(root, 'data/generated/sonlokma-crm-expanded.json'), 'utf8')) as {
    tables: Tables;metadata?:{coverage?:{demoAsOf?:string}}
  }
  const sourceEnd = Date.parse(metadata?.coverage?.demoAsOf??demoAnalysisAsOf)
  const observed: [string,string][] = [['reservations','booked_at'],['reservation_status_events','occurred_at'],
    ['support_tickets','opened_at'],['support_messages','occurred_at'],['support_status_events','occurred_at'],
    ['satisfaction_responses','received_at'],['campaign_events','occurred_at'],['campaign_attributions','attributed_at'],['consent_events','occurred_at']]
  let end=Number.isFinite(sourceEnd)?sourceEnd:Date.parse(demoAnalysisAsOf)
  for(const [table,field] of observed)for(const row of tables[table]??[]){
    const date=Date.parse(String(row[field]))
    if(Number.isFinite(date)&&date>=end)end=date+1
  }
  const staff = new Map<string, Staff>()
  for (const profile of tables.staff_profiles) {
    const membership = tables.staff_roles.filter(row => row.staff_id === profile.id && !row.revoked_at)
    const role = tables.roles.find(row => row.id === membership[0]?.role_id)?.code as StaffRole
    if (membership.length !== 1 || !staffRoles.includes(role)) throw new Error('Personel rolü doğrulanamadı.')
    const id = String(profile.id)
    staff.set(id, { id, name: String(profile.display_name), role, active: profile.active !== false && !profile.archived_at })
  }
  return { tables, staff:labelStaff(staff.values()), asOf:new Date(end).toISOString() }
}

export interface StaffIdentityProvider {
  verify(email: string, password: string): Promise<Staff | undefined>
  get(id: string): Staff | undefined
  emails(): { role: StaffRole; email: string }[]
}

export function demoIdentity(root: string, staff: Map<string, Staff>): StaffIdentityProvider {
  const path = resolve(demoDirectory(root), 'accounts.json')
  const read = (): Record<string, LocalCredential> => {
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
      throw error
    }
  }
  const derive = promisify(scrypt)
  return {
    async verify(email, password) {
      const entry = Object.entries(read()).find(([id, account]) => staff.has(id) && account.email === email)
      const candidate = entry?.[1]
      const digest = await derive(password, candidate?.salt ?? 'sonlokma-demo-unknown-account', 32) as Buffer
      const matches = timingSafeEqual(digest, Buffer.from(candidate?.digest ?? '0'.repeat(64), 'hex'))
      return entry && matches ? this.get(entry[0]) : undefined
    },
    get(id) {
      const profile = staff.get(id)
      const accounts = read()
      const account = Object.hasOwn(accounts, id) ? accounts[id] : undefined
      return profile && account ? { ...profile, active: profile.active && account.active !== false } : undefined
    },
    emails() {
      return Object.entries(read()).flatMap(([id, account]) => {
        const profile = staff.get(id)
        return profile?.active && account.active !== false ? [{ role: profile.role, email: account.email }] : []
      })
    },
  }
}
