export const reservationStates = { delivered:'Teslim edildi', canceled:'İptal edildi', no_show:'Teslim alınmadı', reserved:'Ayrılmış', unknown:'Zamanı belirsiz' } as const
export type ReservationState = keyof typeof reservationStates
export type ReservationKind = 'standard' | 'suspended'
export const reservationTypes = { standard:'Standart', suspended:'Askıda' } as const
export const weekdays = ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz']
export type Counts = Record<ReservationState,number>
export type ReservationSummary = {
  from:string; to:string; partial:boolean; scope:string; total:number; physical:number; success:number|null;
  timely?:{ delivered:number; measured:number; within:number; outside:number; unknown:number };
  counts:Counts; byType:{ kind:ReservationKind; count:number; states:Counts }[];
  heat:number[][]; trend:{ from:string; to:string; standard:number; suspended:number }[];
  causes:{ label:string; count:number }[]; actors:{ label:string; count:number }[];
  attributed:number; businesses:{id:string;name:string}[]; categories:string[];
}
export type ReservationRow = { id:string; code:string; date:string; student:string; business:string; packs:string; type:ReservationKind; status:ReservationState; amount?:number;
  origin?:'synthetic_history'|'website_prototype' }
export type ReservationList = { rows:ReservationRow[]; page:number; total:number; size:number }
export type ReservationDetail = ReservationRow & {
  studentLink?:string; businessId?:string; lines:{name:string;image:string;contents:string[];ordered:number;delivered:number;price?:number}[];
  timeline:{status:string; date:string|null; actor:string|null; reason:string|null}[];
  deliveredAt:string|null; plannedPickupAt?:string; legacySimulatedDeliveryAt?:string; window:{from:string;to:string}|null;
  cases:{label:string;date:string}[]; campaigns:string[];
  allocation?:{ units:number; legacy:number; republished:number };
  finance?:{price:number; paid:number|null; gross:number; commission:number; share:number; contribution:number|null; discount:number; compensation:number[]};
  change?:{version:number};
}
