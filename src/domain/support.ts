export const ticketStates = {open:'Açık',in_progress:'İşlemde',resolved:'Çözümlendi'} as const
export const priorities = {urgent:'Acil',normal:'Normal',high:'Yüksek'} as const
export const slaStates = {on_time:'Hedef içinde',late:'Geç yanıt',waiting:'Hedef devam ediyor',overdue:'Yanıtsız · süre aşıldı',unknown:'Ölçüm yok'} as const
export const queueScopes={active:'Açık ve işlemde',unanswered:'İlk insan yanıtı bekleniyor',measured:'Ölçülebilir ilk yanıt hedefi',
  replied:'İlk insan yanıtı bulunan',resolved:'Çözüm zamanı ölçülebilen'} as const
export type TicketState = keyof typeof ticketStates
export type SlaState = keyof typeof slaStates
export type SupportMetric = {label:string;value:number|null;unit?:string}
export type Ticket = {
  id:string;code:string;category:string;priority:keyof typeof priorities;status:TicketState;owner?:string;ownerId?:string;opened:string
  due:string|null;first:string|null;replyHours:number|null;resolved:string|null;resolveHours:number|null;sla:SlaState
  business?:{id:string;name:string}
  rating?:{score:number;date:string}
}
export type SupportOverview = {
  metrics:SupportMetric[];from:string;to:string;approaching:number;overdue:number;met:number;measured:number
  sla:{priority:'urgent'|'normal';counts:Record<SlaState,number>}[]
  complaints:{key:string;label:string;verified:number;pending:number;unverified:number;impact:number}[]
  workload?:{name:string;id:string;open:number;inProgress:number;resolved:number;urgent:number;met:number;measured:number}[]
  satisfaction:{count:number;eligible:number;mean:number|null;counts:number[]}
  filters:{categories:string[];staff:{id:string;name:string}[];businesses:{id:string;name:string}[]}
}
export type TicketDetail = Ticket & {
  version:number;actions:string[];transitions:TicketState[]
  messages:{id:string;date:string;actor:string;text:string}[]
  history:{id:string;date:string;actor:string;label:string;previous?:string;next?:string;reason?:string}[]
  complaint?:{status:string;label:string;drop:number;percent:number;reason?:string}
  compensation?:{status:string;percent:number;amount:number|null;reason?:string}
  student?:{id:string;name:string};volunteer?:{name:string};reservation?:{id:string;kind:string;bookedAt?:string;status?:string}
}
export type TicketList = {rows:Ticket[];page:number;total:number;size:number;counts:Record<TicketState,number>}
