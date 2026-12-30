export const segments={champions:'Şampiyonlar',loyal:'Sadık müşteriler',potential:'Potansiyel sadık',new:'Yeni müşteriler',attention:'İlgi gerektiren',risk:'Risk altında',sleeping:'Uyuyan müşteriler',lost:'Kaybedilmiş müşteriler'} as const
export type Segment=keyof typeof segments
export type Rfm={r:number;f:number;m:number;code:string;score:number;days:number;frequency:number;money:number;segment:Segment;asOf:string}
export type Cell={r:number;f:number;m?:number;count:number|null;segment?:Segment}
export type Cohort={month:string;size:number;cells:{month:string;count:number|null;partial:boolean;observed:boolean}[]}
export type Analytics={from:string;to:string;asOf:string;admin:boolean;metrics:{label:string;value:number|null}[];
 cells:Cell[];cube:Cell[];segments:{id:Segment;count:number|null;days:number|null;frequency:number|null;money?:number|null;repeat:number|null;category:string;passive:number|null}[];
 cohorts:Cohort[];flows:{from:string;to:string;count:number}[];comparison:{before:string;after:string};
 diagnostic:{group:string;label:string;sample:number;repeat:number;passive:number}[];secondMedian:number|null;frequency:{label:string;count:number}[];
 options:{categories:string[];channels:string[];businesses:{id:string;name:string}[]};scope:number}
