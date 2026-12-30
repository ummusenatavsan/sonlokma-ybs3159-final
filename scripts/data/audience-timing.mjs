const MINUTE = 60_000
const time = value => Date.parse(value)

// Keep the existing audience membership and consent. Normalize only the
// selection timestamp when later generation passes emitted an earlier event.
export function alignAudienceTiming(tables) {
  const first = new Map()
  const consent = new Map(tables.consent_events.map(r => [r.id,r]))
  const key = row => row.campaign_id + '|' + row.student_id
  for (const event of tables.campaign_events.filter(e=>e.kind!=='raw_attribution')) {
    const k=key(event), at=time(event.occurred_at)
    if(!first.has(k)||at<first.get(k))first.set(k,at)
  }
  const changes=[]
  for(const audience of tables.campaign_audiences){
    const at=first.get(key(audience))
    if(at===undefined||time(audience.selected_at)<=at)continue
    const evidence=consent.get(audience.consent_event_id)
    if(!evidence||evidence.status!=='granted'||time(evidence.occurred_at)>at) {
      throw Error('Hedef kitle zamanı düzeltilemedi: '+audience.id)
    }
    const before=audience.selected_at
    audience.selected_at=new Date(Math.max(at-MINUTE,time(evidence.occurred_at))).toISOString()
    changes.push({id:audience.id,before,after:audience.selected_at})
  }
  return changes
}

