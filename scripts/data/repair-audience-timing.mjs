import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { alignAudienceTiming } from './audience-timing.mjs'

const root=new URL('../../',import.meta.url)
const expected='4762d4acfe047e4c6711c2230073b832fc969086c48f645be86939257f87b89e'
const file=name=>new URL(name,root)
const read=name=>JSON.parse(readFileSync(file(name),'utf8'))
const write=(name,data)=>writeFileSync(file(name),JSON.stringify(data,null,2)+'\n')
const fingerprint=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const dataset='data/generated/sonlokma-crm-expanded.json'
const bundle=read(dataset)
if(fingerprint(bundle)!==expected)throw Error('Bu onarım yalnız Aşama 05 ilk teslim parmak izine uygulanır.')
const changes=alignAudienceTiming(bundle.tables)
if(changes.length!==43)throw Error('Beklenen değişiklik sayısı 43.')
const metadata=read('data/generated/metadata.json')
const summary=read('data/generated/data-quality-summary.json')
if([metadata.fingerprint,summary.fingerprint].some(x=>x!==expected))throw Error('Yardımcı JSON sürümü uyuşmuyor.')
const after=fingerprint(bundle)
write(dataset,bundle)
write('data/generated/metadata.json',{...metadata,fingerprint:after})
write('data/generated/data-quality-summary.json',{...summary,fingerprint:after})
write('data/generated/audience-timing-repair.json',{before:expected,after,table:'campaign_audiences',field:'selected_at',changes})
console.log(JSON.stringify({before:expected,after,changes:changes.length}))

