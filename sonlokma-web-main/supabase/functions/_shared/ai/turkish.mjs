import schema from '../natural-language-search.schema.json' with { type: 'json' };

// Yalnız tanınmış sözcükler çıktı olabilir. Serbest metin oturum dışına taşınmaz.
import { normalize, preferences } from './semantics.mjs';
export { normalize };

const foods = {
  firin: ['börek', 'simit', 'poğaça', 'açma', 'ekmek', 'grissini'],
  ogun: ['meze', 'sandviç', 'çorba', 'tavuk', 'pilav', 'salata', 'humus', 'sarma', 'ezme', 'ızgara', 'köfte'],
  tatli: ['pasta', 'sütlaç', 'baklava', 'brownie', 'cheesecake', 'ekler', 'kek', 'kruvasan'],
};
const numbers = ['sifir', 'bir', 'iki', 'uc', 'dort', 'bes', 'alti', 'yedi', 'sekiz', 'dokuz', 'on'];
for (const word of numbers.slice(1, 10)) numbers.push('on ' + word);
numbers.push('yirmi');
const numberToken = '(\\d+|' + numbers.join('|') + ')';
const quantityPattern = new RegExp('\\b' + numberToken + '\\s*(?:adet|tane|(?:(?:tatli|firin|ogun) )?paketi?)(?![a-z])', 'g');
const validDate = (value) => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      value,
    )
  ) return false;
  const date = value.slice(0, 10);
  return Number.isFinite(Date.parse(value)) && new Date(date).toISOString().slice(0, 10) === date;
};

// Doğal dil sözleşmesinin alan, tür, üst sınır ve zaman sırası denetimleri.
export function validFilters(value) {
  if (
    !value || typeof value !== 'object' || Array.isArray(value) ||
    Object.keys(value).length !== schema.required.length ||
    !schema.required.every((key) => Object.hasOwn(value, key))
  ) return false;
  const fields = schema.properties;
  for (const key of ['intent', 'category', 'sort_by']) {
    if (!fields[key].enum.includes(value[key])) return false;
  }
  for (const key of ['max_budget', 'quantity']) {
    const n = value[key];
    if (n !== null && (!Number.isInteger(n) || n < fields[key].minimum || n > fields[key].maximum)) {
      return false;
    }
  }
  const { keywords, pickup_from: start, pickup_until: end } = value;
  return Array.isArray(keywords) && keywords.length <= fields.keywords.maxItems &&
    keywords.every((word) =>
      typeof word === 'string' && word.trim() && word.length <= fields.keywords.items.maxLength
    ) &&
    (start === null || validDate(start)) && (end === null || validDate(end)) &&
    (!start || !end || Date.parse(start) < Date.parse(end));
}

function pickupWindow(text, now) {
  const day = (offset) => new Date(now + (offset * 24 + 3) * 3600000).toISOString().slice(0, 10);
  const tomorrow = /\byarin\b/.test(text);
  if (
    (tomorrow && /\bbugun\b/.test(text)) ||
    /\b(?:pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar|haftaya)\b|\d([./-])\d{1,2}\1\d/.test(text)
  ) return null;
  const offset = tomorrow ? 1 : 0;
  const at = (minute) =>
    day(offset + Math.floor(minute / 1440)) + 'T' +
    String(Math.floor(minute / 60) % 24).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0') +
    ':00+03:00';
  const range = /\b(\d{1,2})(?:[:.](\d\d))?\s*(?:-|–|ile)\s*(\d{1,2})(?:[:.](\d\d))?\b/.exec(text);
  const clock = (h, m = '00') => {
    if (+h > 23 || +m > 59) return NaN;
    const evening = /\b(?:aksam|ogleden sonra)\b/.test(text);
    return (+h + (evening && +h > 0 && +h < 12 ? 12 : 0)) * 60 + +m;
  };
  if (range) {
    const start = clock(range[1], range[2]), end = clock(range[3], range[4]);
    return start < end ? [at(start), at(end)] : null;
  }
  const times = [...text.matchAll(/\b(?:saat |aksam |sabah )?(\d{1,2})(?:[:.](\d\d)\b|\b)/g)]
    .filter((m) =>
      m[2] || /^[a-z]/.test(m[0]) ||
      /^'?(?:dan|den|tan|ten|da|de|ta|te|a|e)\b/.test(text.slice(m.index + m[0].length))
    );
  if (!times.length) {
    if (/\b(?:saat|aksam|sabah|ogle|gece)\b|\d:/.test(text)) return null;
    return tomorrow || /\bbugun\b/.test(text) ? [at(0), at(1440)] : [null, null];
  }
  if (times.length !== 1) return null;
  const minute = clock(times[0][1], times[0][2]);
  if (!Number.isFinite(minute)) return null;
  if (/\bsonra\b/.test(text)) return [at(minute), null];
  if (/\b(?:once|kadar)\b/.test(text)) return [at(0), at(minute)];
  return [at(minute), at(minute + 1)];
}

export function parseSearch(raw, now) {
  let text = normalize(raw).replace(/\S+@\S+|https?:\/\/\S+/g, ' ');
  if (/alerj|gluten|laktoz|intolerans|capraz temas|icerm[eiy]|vegan|vejetaryen|\b[a-z]+s[iu]z\b|bulunmasin|hassasiyet/.test(text)) {
    return { status: 'manual', reason: 'preference' };
  }
  const extra = ['kurabiye', 'peynir', 'çikolata', 'ceviz', 'fındık', 'ıspanak', 'patates', 'pizza', 'hamburger',
    'makarna', 'sebze', 'menemen', 'omlet', 'lavaş', 'kraker', 'kebap', 'profiterol', 'kadayıf', 'döner'];
  const intent = preferences(text, [...Object.values(foods).flat(), ...extra]);
  if (!intent) return { status: 'manual', reason: 'preference' };
  const { wanted, excluded } = intent;
  const original = text;
  text = intent.text.replace(/\s+/g,' ').trim();
  text = text.replace(/(?<!\d\s*)₺\s*(\d+(?:[.,]\d{1,2})?)/g, '$1 tl')
    .replace(/\bbutce(?:m|miz)?\s*:?\s*(\d+(?:[.,]\d{1,2})?)\b(?![.,]\d|\s*(?:tl|lira|₺))/g, '$1 tl')
    .replace(/\b(aksam|sabah|saat) ([a-z]+?)'?(den|dan|ten|tan|de|da|te|ta)?\b/g,
      (all, when, word, suffix) => numbers.includes(word)
        ? when + ' ' + numbers.indexOf(word) + (suffix ? "'" + suffix : '') : all);
  const amounts = [...text.matchAll(/(?<![\d.,-])(\d+)(?:[.,](\d{1,2}))?\s*(?:tl(?=\b|(?:ye|ya|den|dan|e|a)\b)|₺|lira\w*)/g)];
  if (
    amounts.length > 1 ||
    /\d+\s*(?:[-–]|ile|veya)\s*\d+\s*(tl|₺|lira)|\ben az\b|\buzeri\b|daha fazla/.test(text)
  ) {
    return { status: 'clarify', reason: 'budget' };
  }
  let budget = null;
  if (amounts.length) {
    const [token, whole, decimal = ''] = amounts[0];
    budget = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
    const tail = text.slice(amounts[0].index + token.length);
    const modifier = /^\s*'?(?:den|dan|ye|ya|e|a)?\s*(altinda|alti|daha az|az|dusuk|kadar)\b/.exec(tail);
    if (modifier && modifier[1] !== 'kadar') budget--;
    text = text.slice(0, amounts[0].index) + ' ' + tail.slice(modifier?.[0].length ?? 0);
  } else if (/\b(?:butce\w*|tl|lira\w*)\b|₺/.test(text)) return { status: 'clarify', reason: 'budget' };
  const counts = [...text.matchAll(quantityPattern)];
  if (
    counts.length > 1 || /(?:\d[.,]|-)\d+\s*(adet|paket|tane)|\byirmi [a-z]+ (?:adet|paket|tane)\b/.test(text)
  ) return { status: 'clarify', reason: 'quantity' };
  const quantity = counts.length
    ? (/^\d+$/.test(counts[0][1]) ? +counts[0][1] : numbers.indexOf(counts[0][1]))
    : null;
  const window = pickupWindow(text, now);
  if (!window) return { status: 'clarify', reason: 'pickup' };
  const keywords = [], categories = new Set();
  for (const word of extra) {
    if (new RegExp('\\b' + normalize(word) + '\\w*').test(text)) keywords.push(word);
  }
  if (/\b(?:ana yemek|ogun)\b/.test(text)) categories.add('ogun');
  if (wanted.includes('tatlı')) categories.add('tatli');
  const explicitCategory = intent.explicit || /\b(?:firin|ogun)\b/.test(text.replace(/\bfirin sutlac/g,'sutlac'));
  for (const [category, words] of Object.entries(foods)) {
    if (
      new RegExp('\\b' + category + '(?:lar|ler|si|i)?\\b').test(text.replace(/\bfirin sutlac/g, 'sutlac'))
    ) categories.add(category);
    for (const word of words) {
      if (new RegExp('\\b' + normalize(word) + '(?:li|lu|ler|lar|i|u)?\\b').test(text)) {
        categories.add(category);
        keywords.push(word);
      }
    }
  }
  if (categories.size > 1 && /\b(?:veya|ya da)\b/.test(original) || keywords.length > 8) {
    return { status: 'clarify', reason: 'category' };
  }
  if (categories.size > 1) {
    categories.clear();
    if (explicitCategory) {
      const category = /\b(firin|ogun|tatli) (?:kategorisi\w*|paket\w*)\b/.exec(original)?.[1]
        ?? /\b(firin|ogun)\b/.exec(text)?.[1];
      if (category) categories.add(category);
    }
  }
  let requested = quantity;
  if (requested === null && keywords.length === 1) {
    const match = new RegExp('\\b' + numberToken + ' ' + normalize(keywords[0]) + '\\b').exec(text);
    if (match) requested = /^\d+$/.test(match[1]) ? Number(match[1]) : numbers.indexOf(match[1]);
  }
  const order = /siparis ver|satin al|rezerve et|ayirt/.test(text);
  const known = wanted.length || excluded.length || keywords.length || categories.size || budget !== null || quantity !== null || window[0] ||
    /\bpaket/.test(text);
  const filters = {
    intent: order ? 'order_request' : known ? 'search' : 'unknown',
    max_budget: budget,
    category: [...categories][0] ?? null,
    pickup_from: window[0],
    pickup_until: window[1],
    keywords,
    quantity: requested,
    sort_by: wanted.includes('ekonomik') || /en ucuz|fiyata gore|artan fiyat/.test(original)
      ? 'price_asc'
      : /en erken|teslim saatine gore/.test(text)
      ? 'pickup_asc'
      : 'relevance',
  };
  if (!validFilters(filters)) return { status: 'clarify', reason: 'limits' };
  return { status: known ? 'search' : 'clarify', filters, wanted, excluded, explicitCategory };
}

// Beyan edilen kalan malzemeler gerçek stok veya paket başına miktar sayılmaz.
export function parseDraftText(text, slots) {
  const value = normalize(text);
  const foodsByName = new Map(
    [...Object.values(foods).flat(), 'kurabiye'].map((word) => [normalize(word), word]),
  );
  const parts = value.match(/^(\d{1,3}) paket(?: hazirla| olustur)?[,:]?\s+her paket(?:e|te)\s+(.+?)[.!]?$/);
  if (!parts) {
    const mentioned = [...value.matchAll(/\b(\d{1,3})\s+(?:(?:adet|dilim|porsiyon|tane) )?([a-z]+)\b/g)]
      .filter((m) => foodsByName.has(m[2]) && +m[1] > 0)
      .map((m) => ({ food: foodsByName.get(m[2]), quantity: +m[1] }));
    return { status: 'clarify', reason: 'composition', mentioned };
  }
  const items = [];
  for (const phrase of parts[2].split(/\s*(?:,| ve )\s*/)) {
    const line = /^([1-9]\d{0,2}) (?:adet )?(.+)$/.exec(phrase);
    const matches = line ? slots.filter((slot) => normalize(slot.name) === line[2]) : [];
    if (matches.length !== 1 || items.some((i) => i.slotId === matches[0].slotId)) {
      return { status: 'clarify', reason: 'items' };
    }
    items.push({ slotId: matches[0].slotId, units: +line[1] });
  }
  return { quantity: +parts[1], items };
}
