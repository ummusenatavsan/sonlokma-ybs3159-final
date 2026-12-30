export type Errors={mae:number;rmse:number;wape:number|null;bias:number;n:number}
export type Demand={version:string;asOf:string;method:string|null;horizon:number;kind:string;days:number;observations:number;history:{date:string;value:number}[];
 forecast:{date:string;value:number;low:number|null;high:number|null}[];methods:{name:string;validation:Errors;test:Errors|null}[];
 periods:{train:string;validation:string;test:string};options:{categories:string[];businesses:{id:string;name:string}[]};
 categories:{label:string;total:number|null;method:string|null}[]}
export type Churn={version:string;asOf:string;horizon:number;eligible:number;passive:number;never:number;
 tiers:{key:string;label:string;count:number|null;condition:string}[];validation:Classification;test:Classification;
 periods:{validation:string;test:string};business?:{id:string;name:string;current:number;prior:number;cancel:number;priorCancel:number;noShow:number}[]}
export type Classification={tp:number;fp:number;fn:number;tn:number;precision:number|null;recall:number|null;f1:number|null}
export type ServiceRisk={asOf:string;version:string;total:number;approaching:number;overdue:number;unknown:number;
 queue:{id:string;code:string;priority:string;hours:number;age:number;overdue:boolean}[];
 distribution:{label:string;urgent:number;normal:number}[];weekly:{label:string;count:number}[]}
export type Recommendation={id:string;group:string;title:string;count:number;priority:string;detail:string;action:string;href:string}
