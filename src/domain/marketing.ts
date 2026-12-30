export const channels=['uygulama','e-posta'] as const
export const goals=['İlk sipariş','Yeniden etkileşim','Yeniden kazanım','Sadakat','Kategori fırsatı'] as const
export const campaignTypes=['Edinim','Bağlılık','Geri kazanım'] as const
export const campaignStates={historical:'Tarihsel',synthetic_complete:'Tamamlandı',draft:'Taslak',pending:'Onay bekliyor',approved:'Onaylandı',changes:'Düzenleme gerekli',rejected:'Reddedildi',scheduled:'Planlandı',archived:'Arşivlendi'} as const
export type AudienceRules={badge:string;life:string;minDays:string;maxDays:string;frequency:string;category:string;paid:string;repeat:string;rfm:string;union:string}
export const noRules:AudienceRules={badge:'',life:'',minDays:'',maxDays:'',frequency:'',category:'',paid:'',repeat:'',rfm:'',union:''}
export type Plan={name:string;goal:string;type:string;channel:string;from:string;to:string;budget:string;message:string;promotion:string;rules:AudienceRules}
export const emptyPlan:Plan={name:'',goal:'',type:'',channel:'uygulama',from:'',to:'',budget:'',message:'',promotion:'',rules:noRules}
export type AudiencePreview={matched:number;eligible:number;excluded:number;badges:{label:string;count:number}[];life:{label:string;count:number}[]}
export type CampaignPoint={id:string;name:string;channel:string;status:keyof typeof campaignStates;from:string;to:string;goal?:string;owner?:string;
 audience:number|null;reach:number|null;engagement:number|null;converted:number|null;deliveries:number|null;acquired:number|null;rate:number|null;ctr:number|null;raw:number;
 stages:{label:string;count:number}[];linked:boolean;denominator:string;clicks:number|null;exposures:number|null;promotionRedemptions?:number;
 finance?:{cost:number|null;value:number|null;roas:number|null;cpa:number|null;budget:number|null}}
export type CampaignOverview={from:string;to:string;partial:boolean;planEarliest:string;rows:CampaignPoint[];performanceUnavailable?:boolean;
 channelPerformance:{channel:string;exposures:number|null;clicks:number|null;reached:number|null;converted:number|null;measuredCampaigns?:number}[];
 metrics:{label:string;value:number|null;unit?:string}[];categories:string[];promotions:{id:string;code:string;from:string;to:string}[];
 opportunities:{label:string;life:string;eligible:number}[];summary:{audience:number|null;deliveries:number|null;planned:number;converted:number|null;reached:number|null}}
export type DraftEvent={state:keyof typeof campaignStates;previous:string|null;actor:string;date:string;reason:string}
export type CampaignDetail=CampaignPoint & {plan?:Plan;version?:number;actions?:string[];history?:DraftEvent[];preview?:AudiencePreview}
export type CampaignList={rows:CampaignPoint[];total:number;page:number;size:number}

