export const scenarioNames={commission:'Komisyon',discount:'İndirim ve talep',winback:'Edinim ve yeniden kazanım',delivery:'Teslimat iyileştirme',solidarity:'Askıda paket',sla:'Destek SLA'} as const
export type Scenario=keyof typeof scenarioNames
export type Input={key:string;label:string;min:number;max:number;step:number;value:number}
export const scenarioInputs:Record<Scenario,Input[]>={
 commission:[{key:'rate',label:'Alternatif komisyon (%)',min:0,max:50,step:1,value:15},{key:'lift',label:'Hacim değişimi (%)',min:-100,max:200,step:1,value:0}],
 discount:[{key:'discount',label:'Paket indirimi (%)',min:0,max:80,step:1,value:10},{key:'lift',label:'Talep değişimi (%)',min:-100,max:200,step:1,value:0},{key:'completion',label:'Teslim oranı (%)',min:0,max:100,step:1,value:85},{key:'aov',label:'Ortalama işlem tutarı (TL)',min:0,max:10000,step:1,value:100},{key:'cost',label:'Kampanya maliyeti (TL)',min:0,max:100000,step:1,value:0}],
 winback:[{key:'conversion',label:'Varsayılan dönüşüm (%)',min:0,max:100,step:1,value:0},{key:'frequency',label:'Öğrenci başına işlem',min:1,max:20,step:.1,value:1},{key:'completion',label:'Teslim oranı (%)',min:0,max:100,step:1,value:85},{key:'aov',label:'Ortalama işlem tutarı (TL)',min:0,max:10000,step:1,value:100},{key:'cost',label:'Kampanya maliyeti (TL)',min:0,max:100000,step:1,value:0}],
 delivery:[{key:'noShow',label:'Gelmedi azalması (%)',min:0,max:100,step:1,value:10},{key:'cancellation',label:'İptal azalması (%)',min:0,max:100,step:1,value:10},{key:'completion',label:'Önlenen vakadan teslim oranı (%)',min:0,max:100,step:1,value:50}],
 solidarity:[{key:'gifts',label:'Ek katkı sayısı',min:0,max:10000,step:1,value:0},{key:'gift',label:'Ortalama katkı (TL)',min:0,max:10000,step:1,value:90},{key:'package',label:'Birim finansman (TL)',min:1,max:10000,step:1,value:90},{key:'completion',label:'Teslim oranı (%)',min:0,max:100,step:1,value:80}],
 sla:[{key:'improvement',label:'Yanıt süresinde iyileşme (%)',min:0,max:100,step:1,value:10}]
}
export type ScenarioValues=Record<string,number>
export type ScenarioResult={version:string;from:string;to:string;asOf:string;method:string;notes:string[];assumptions:{values:ScenarioValues;channel:string;funding:string;kind:string;source:string;audience:string[]};
 metrics:{label:string;unit:'money'|'count'|'ratio';base:number|null;value:number|null;change:number|null;relative:number|null}[];
 heat?:{discount:number;lift:number;value:number}[]}
export type PivotQuery={fact:string;rows:string;columns:string;depth:string;measures:string[];filters:Record<string,string>;from?:string;to?:string;sort?:'label'|'value'}
export type PivotMeta={facts:{id:string;label:string;dimensions:{id:string;label:string}[];measures:{id:string;label:string;unit:string}[];values:Record<string,string[]>}[];
 templates:{label:string;query:PivotQuery}[]}
export type PivotResult={from:string;to:string;asOf:string;rows:string[];columns:string[];depth:string[];version:string;
 cells:{row:string;column:string;depth:string;values:Record<string,number|null>;count:number|null}[];total:Record<string,number|null>;
 axes:{rows:string;columns:string;depth:string};notes:string[]}
