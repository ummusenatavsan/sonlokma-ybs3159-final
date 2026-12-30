import { normalize } from './semantics.mjs';

// Konu başına ve yorum başına bir oy. Bilinmeyen konulara etiket atanmaz.
const categories = {
  taste: /^(lezzet|tatli|tadi|tat$|taze|bayat|tuzlu|tatsiz|pism|yanik|cig$|yemek|simit|pogaca|borek|pasta)/,
  value: /^(fiyat|ucret|pahali|ucuz|ekonomik|porsiyon|butce|hesapli|indirim)/,
  service: /^(servis|hizmet|calisan|personel|ekip|kasiyer|ilgi|kibar|nazik|kaba|guler|saygi)/,
  hygiene: /^(temiz|kirli|hijyen|pis$|pislik|lekeli|tertemiz|eldiven)/,
  packaging: /^(paketle|ambalaj|kutu|poset|sizdir|sizinti|dokul|ezil|kapak)/,
  pickup: /^(teslim|bekle|beklet|gecik|zamaninda|sirada|hazirdi|dakika|randevu)/,
};
const positive = /^(iyi|guzel|mukemmel|lezzetli|harika|taze|begen(d|i)|uygun|hesapli|ekonomik|ucuz|makul|hizli|zamaninda|guler|nazik|kibar|ilgili|temiz|tertemiz|hijyenik|saglam|ozenli|kusursuz|basarili|memnun|doyurucu|super|kaliteli|hazirdi|tesekkur|pratik)/;
const negative = /^(kotu|berbat|lezzetsiz|bayat|tatsiz|yanik|pahali|yuksek|yavas|gecik|gec$|gecti|beklet|bekled|beklemed|kaba|ilgisiz|kirli|pis$|hijyensiz|lekeli|ozensiz|ezil|acilmis|sizdir|dokul|sorun|eksik|yetersiz|begenme|sikayet|rezalet|saygisiz|soguk|hayal)/;
const tone = n => n > 0 ? 'positive' : n < 0 ? 'negative' : 'neutral';

export function classifyReview(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 10000) throw Error('invalid_review');
  const scores = new Map();
  let overall = 0;
  for (const clause of normalize(text).split(/[.!?,;:]+|\b(?:ama|ancak|fakat|oysa|lakin)\b/)) {
    const words = clause.match(/[a-z]+/g) ?? [];
    let topics = new Set(), score = 0, hasOpinion = false;
    const flush = () => {
      for (const key of topics) scores.set(key, (scores.get(key) ?? 0) + Math.sign(score));
      overall += Math.sign(score);
      topics = new Set();
      score = 0;
      hasOpinion = false;
    };
    for (const [i, word] of words.entries()) {
      const matches = Object.keys(categories).filter(key => categories[key].test(word));
      if (hasOpinion && topics.size && matches.some(key => !topics.has(key))) flush();
      for (const key of matches) topics.add(key);
      let value = negative.test(word) ? -1 : positive.test(word) ? 1 : 0;
      if (word === 'yok' && words[i-1] === 'hijyen') value = -1;
      if (!value) continue;
      if (/^(degil|yok|olma)/.test(words[i+1] ?? '') ||
        /^(beklemed|bekletmed|gecikmed|dokulmed|sizdirmad)/.test(word)) value *= -1;
      score += value;
      hasOpinion = true;
    }
    flush();
  }
  return { sentiment: tone(overall), topics: Object.fromEntries([...scores].map(([k,v]) => [k,tone(v)])) };
}

// Yalnız sunucu tarafındaki izinli kaynak çağırır. Serbest metin RPC'ye veya modele gitmez.
export async function recordReview(rpc, row) {
  if (typeof row?.permitted !== 'boolean') throw Error('missing_permission');
  const result = row.permitted ? classifyReview(row.text) : null;
  return await rpc('record_review_signal_v1', {
    shop: row.businessId, source_id: row.id, occurred: row.occurredAt, source_revision: row.revision,
    allowed: row.permitted, tone: result?.sentiment ?? null, labels: result?.topics ?? {},
  });
}

const actions = {
  taste: ['Paketleri hazırlarken ürünlerin tazeliğini kontrol et.', 'Benzer ürünleri aynı porsiyon ölçüsüyle hazırla.', 'En çok beğenilen ürünleri belirlemek için teslimde kısa bir geri bildirim iste.'],
  value: ['Paket açıklamasında her ürünün adedini belirt.', 'Öğrencilerin fiyatı değerlendirebilmesi için porsiyon büyüklüğünü yaz.', 'Teslim sırasında paketin fiyatına göre beklentiyi karşılayıp karşılamadığını sor.'],
  service: ['Yoğun saatlerde bir çalışanı teslim noktasında öğrencileri karşılamakla görevlendir.', 'Çalışanlarla sık sorulan sorular için kısa bir yanıt listesi hazırla.', 'Teslimden önce öğrenciye paketin içeriğini kısaca anlat.'],
  hygiene: ['Paketleme alanının temizlik kontrolünü vardiya başlangıcında kaydet.', 'Temiz ambalajlar için ayrı ve kapalı bir saklama alanı ayır.', 'Vardiya sonunda temizlik listesini ekip sorumlusuyla gözden geçir.'],
  packaging: ['Teslimden önce kapakların tam kapandığını kontrol et.', 'Ezilebilecek ürünleri ağır ürünlerden ayrı yerleştir.', 'Ambalajı kısa bir taşıma denemesiyle kontrol et.'],
  pickup: ['Paketleri teslim saatine göre sırala ve teslim aralığı başlamadan hazırla.', 'Teslim noktasını girişten görülebilen bir işaretle belirt.', 'Yoğun saatlerde bekleme süresini ölç ve teslim görevini ekip içinde paylaş.'],
};
const valid = n => Number.isSafeInteger(n) && n >= 0;
export const minimumReviews = 3;
export function reviewSummary(ctx) {
  const counts = s => ({ positive:s.positive, neutral:s.neutral ?? 0, negative:s.negative });
  const sum = s => s.positive + s.neutral + s.negative;
  const sentiment = ctx.sentiment ? counts(ctx.sentiment) : null;
  if (sentiment && !Object.values(sentiment).every(valid)) return { status:'manual' };
  const total = sentiment ? sum(sentiment) : null;
  const rows = (ctx.topics ?? []).filter(t => Object.hasOwn(actions,t.topic) &&
    Object.values(counts(t)).every(valid) && sum(counts(t)) > 0)
    .map(t => ({ topic:t.topic, ...counts(t) }));
  if (!total && !rows.length) return { status:'empty', total:0 };
  if (rows.some(r => total != null && sum(r)>total)) return { status:'manual' };
  const enough = (total ?? Math.max(0,...rows.map(sum))) >= minimumReviews;
  const result = { status:enough ? 'summary' : 'insufficient', minimum:minimumReviews,
    total, sentiment, topics:rows, strengths:[], areas:[], improvements:[] };
  if (!enough) return result;
  result.strengths = rows.filter(t => t.positive > t.negative).sort((a,b) => b.positive-a.positive).map(t=>t.topic);
  const ranked = rows.slice().sort((a,b)=> b.negative-a.negative || sum(b)-sum(a));
  result.areas = ranked.filter(t=>t.negative>0).map(t=>t.topic);
  const priority = result.areas.length ? result.areas : ranked.map(t=>t.topic);
  if (!priority.length) return { ...result, status:'unclear' };
  for (let i=0; i<3; i++) {
    const topic = priority[i % priority.length];
    result.improvements.push({ topic, action:actions[topic][Math.floor(i/priority.length)] });
  }
  return result;
}
