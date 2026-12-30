import assert from 'node:assert/strict'
import { packageDemo } from '../server/packageDemo.ts'
import { loadDemoData } from '../server/demoStaff.ts'
const root=process.cwd()
const demo=packageDemo(root,loadDemoData(root).tables)
const items=demo.view().packages
assert.equal(items.length,11)
assert.equal(new Set(items.map(p=>p.id)).size,11)
assert.equal(demo.update('web','bilinmeyen'),false)
assert.ok(demo.update('web','P001'))
assert.ok(demo.update('assistant','P003'))
assert.equal(demo.view().selected,'P001')
assert.equal(demo.view().recommended,'P003')
assert.ok(demo.update('web','P002'))
assert.equal(demo.view().recommended,'')
console.log('PASS · Web, asistan ve CRM paketleri')
