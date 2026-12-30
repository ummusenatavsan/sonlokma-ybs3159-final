import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes, scryptSync } from 'node:crypto'
import { loadDemoData, demoDirectory } from '../server/demoStaff.ts'

const root = process.cwd()
const directory = demoDirectory(root)
const path = resolve(directory, 'accounts.json')
if (existsSync(path)) {
  console.error('Demo hesapları zaten var. İlk kurulum çıktısını kullanın.')
  process.exit(1)
}

mkdirSync(directory, { recursive: true, mode: 0o700 })
const { staff } = loadDemoData(root)
const entries = [...staff.values()].map((profile, index) => {
  const email = 'personel-' + (index + 1) + '@example.invalid'
  const password = randomBytes(18).toString('base64url')
  const salt = randomBytes(16).toString('hex')
  const digest = scryptSync(password, salt, 32).toString('hex')
  return { profile, email, password, salt, digest }
})

writeFileSync(path, JSON.stringify(Object.fromEntries(entries.map(({ profile, email, salt, digest }) =>
  [profile.id, { email, salt, digest, active: true }])), null, 2), { flag: 'wx', mode: 0o600 })
console.table(entries.map(({ profile, email, password }) =>
  ({ Personel: profile.name, Rol: profile.role, 'E-posta': email, 'Demo şifre': password })))

