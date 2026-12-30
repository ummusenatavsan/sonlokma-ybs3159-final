export const packageStates={pending:'Ödeme bekliyor',published:'Kullanılabilir',allocated:'Rezerve edildi',delivered:'Teslim edildi',canceled:'İptal edildi',expired:'Teslim süresi doldu',no_show:'Teslim alınmadı',unknown:'Durum kanıtı eksik'} as const
export const volunteerSegments={never:'Henüz katkı yok',first:'İlk katkı',repeat:'Tekrar katkı',regular:'Düzenli katkı',risk:'Pasifleşme riski',passive:'Pasif'} as const
export type UnitState=keyof typeof packageStates
export type Segment=keyof typeof volunteerSegments
export type Metric='amount'|'units'|'people'|'first'|'repeat'
export type Volunteer={id:string;name:string;email:string;created:string;verified:string;segment:Segment;frequency:number;amount:number;units:number;delivered:number;first:string|null;last:string|null;days:number|null;history:Contribution[]}
export type Contribution={id:string;date:string;package:string;business:string;amount:number;units:number;delivered:number;states:UnitState[]}
export type PackageRow={id:string;name:string;business:string;businessId:string;state:UnitState;paidAt:string|null;deliveredAt:string|null;events?:{kind:string;date:string}[];
 publicationWindows?:{id:string;startsAt:string;endsAt:string}[]}
export type BusinessPoint={id:string;name:string;funded:number;published:number;allocated:number;delivered:number;canceled:number;expired:number;rate:number|null}
export type SuspendedOverview={from:string;to:string;privateDirectory:boolean;limited:boolean;metrics:{key:string;label:string;value:number|null;money?:boolean}[];
 states:{key:UnitState;count:number}[];segments:{key:Segment;count:number}[];
 matrix:{band:string;frequency:number;count:number;amount:number|null}[];
 trend:{from:string;to:string;amount:number|null;units:number;people:number;first:number;repeat:number}[];
 businesses:BusinessPoint[];impact:{students:number;delivered:number;amount:number|null;repeat:number|null;success:number|null;badges:{label:string;count:number}[];unknownBadges:number}}
export type Directory<T>={rows:T[];page:number;size:number;total:number}
