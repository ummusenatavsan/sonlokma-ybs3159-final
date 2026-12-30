// Yalnızca sözlük etiketleri döner. Tahmini eşleşmeler içerik veya besin değeri beyanı değildir.
export const normalize = (text) =>
  text.normalize('NFC').toLocaleLowerCase('tr-TR')
    .replaceAll('ı', 'i').replaceAll('ş', 's').replaceAll('ğ', 'g').replaceAll('ü', 'u')
    .replaceAll('ö', 'o').replaceAll('ç', 'c').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

const concepts = [
  [
    'tuzlu',
    'tuzlu|tuzluca|tuzluluk|tuzlu atistirmaliklar',
    'simit|pogaca|borek|sandvic|acma|tuzlu|gevrek|grissini|kraker',
  ],
  [
    'tatlı',
    'tatli|tatlicik|sekerli|tatli krizim|tatli bir sey|tatlimsi',
    'brownie|cheesecake|baklava|sutlac|pasta|ekler|kek|cikolata|tatli|kadayif|profiterol',
  ],
  [
    'kahvaltılık',
    'kahvalti\\w*|sabahlik|gune baslamak|sabahlari yemelik',
    'kahvalti|simit|pogaca|acma|gevrek|omlet|menemen',
  ],
  [
    'doyurucu',
    'doyurucu|doyur\\w+|tok tut\\w*|karnimi doyur\\w*|karnim ac|cok aciktim|doymak|acim|tikabasa',
    'ana yemek|tavuk|pilav|borek|kofte|makarna|doyurucu|kebap',
  ],
  [
    'atıştırmalık',
    'atistir\\w*|atistirmalik|ara ogun|cerezlik|bir seyler kemir\\w*|ayakustu|cayin yanina|kahve yanina|kahvenin yanina',
    'kurabiye|kruvasan|sandvic|grissini|kraker|atistirmalik|biskuvi',
  ],
  [
    'ev yemeği',
    'ev yemek\\w*|ev yemeg\\w*|sulu yemek\\w*|anne yemeg\\w*|ev usulu',
    'corba|pilav|sebze(?!li sandvic)|ana yemek|ev yemeg|sulu yemek|fasulye|nohut',
  ],
  [
    'hafif öğün',
    'hafif\\w*(?: bir)?(?: ogun| yemek)?|agir olmayan|midemi yormayacak|ferah bir ogun',
    'salata|meze|sandvic|humus|cacik',
  ],
  [
    'ekonomik',
    'ekonomik|uygun fiyat\\w*|hesapli|ucuz\\w*|butce dostu|ogrenci isi|cep dostu|cebimi yakma\\w*|dusuk fiyat\\w*|butceme uygun|pahali olmasin',
    '',
  ],
].map(([label, request, evidence]) => ({
  label,
  request: new RegExp('\\b(?:' + request + ')\\b', 'g'),
  evidence: new RegExp('\\b(?:' + evidence + ')(?:ler|lar|li|lu|si|su|i|u|yi|yu|ler[iu]|lar[iu])?\\b'),
}));

const aliases = new Map(Object.entries({
  gevrek: 'simit',
  pogca: 'pogaca',
  pogacha: 'pogaca',
  sandwic: 'sandvic',
  sandwich: 'sandvic',
  sandvich: 'sandvic',
  browni: 'brownie',
  bravni: 'brownie',
  cizkek: 'cheesecake',
  croissant: 'kruvasan',
  kurvasan: 'kruvasan',
  tuzluya: 'tuzlu',
  tuzumsu: 'tuzlu',
  tatliya: 'tatli',
  simt: 'simit',
  simidi: 'simit',
  boregi: 'borek',
  tavugu: 'tavuk',
  sandvici: 'sandvic',
  sandvicler: 'sandvic',
}));
const spelling = (text) => text.replace(/[a-z]+/g, (word) => aliases.get(word) ?? word);

// Yalnızca istek tarafında tek ekleme, silme, değiştirme veya harf takası.
function near(word, target) {
  if (Math.abs(word.length - target.length) > 1) return false;
  let i = 0;
  while (i < word.length && word[i] === target[i]) i++;
  if (word.length > target.length) return word.slice(i + 1) === target.slice(i);
  if (word.length < target.length) return target.slice(i + 1) === word.slice(i);
  return word.slice(i + 1) === target.slice(i + 1) ||
    word[i] === target[i + 1] && word[i + 1] === target[i] && word.slice(i + 2) === target.slice(i + 2);
}

function correct(text, foods) {
  const vocabulary = [
    ...new Set(
      [...foods, ...concepts.map((c) => c.label), 'kahvaltı', 'ekonomik', 'hafif']
        .map(normalize).filter((term) => term.length >= 5 && !term.includes(' ')),
    ),
  ];
  return text.replace(/[a-z]{5,}/g, (word) => {
    if (vocabulary.includes(word) || /^(?:saat|paket|teslim|butce|yarin|bugun)/.test(word)) return word;
    const matches = vocabulary.filter((term) => near(word, term));
    return matches.length === 1 ? matches[0] : word;
  });
}

export function preferences(source, foods) {
  let text = correct(spelling(source), foods);
  const excluded = new Set(), wanted = new Set();
  const negative =
    '(?:\\s+(?:bir sey(?:ler)?|paket(?:i)?|falan))?\\s+(?:istemiyor\\w*|istemiyom|istemem|sevmiyor\\w*|olmasin|olmayan|haric|degil|olmadan|yemem|yemiyorum)\\b';
  const removeNegative = (pattern, label) => {
    text = text.replace(new RegExp('(?:' + pattern + ')' + negative, 'g'), () => {
      excluded.add(label);
      return ' ';
    });
  };
  text = text.replace(/\bpahali olmasin\b/g, 'ekonomik')
    .replace(/\b([a-z]+) (?:ve|veya|ya da) ([a-z]+) (istemiyorum|sevmiyorum|olmasin)\b/g, '$1 $3, $2 $3')
    .replace(/\bne ([a-z]+) ne (?:de )?([a-z]+)(?: istiyorum)?\b/g, '$1 istemiyorum, $2 istemiyorum');
  for (const concept of concepts) removeNegative(concept.request.source, concept.label);
  for (const food of foods) removeNegative('\\b' + normalize(food) + '(?:li|lu|ler|lar)?\\b', food);
  if (
    /olmasin|istemiyor|istemiyom|istemem|haric|degil|olmadan|olmayan|sevmiyor|yemem|yemiyorum/.test(
      text.replace('agir olmayan', ''),
    )
  ) return null;
  const explicit = /\b(?:tatli|firin|ogun) (?:kategorisi\w*|paket\w*)\b/.test(text);
  for (const concept of concepts) {
    text = text.replace(concept.request, () => {
      wanted.add(concept.label);
      return ' ';
    });
  }
  return { text, wanted: [...wanted], excluded: [...excluded], explicit };
}

function evidenceText(value) {
  return spelling(normalize(value ?? '')).split(/[.,;!?]/)
    .filter((part) => !/\b(?:olabilir|olmadan|yok|icermez|icermeyen|degil|belirsiz|muhtemel)\b/.test(part))
    .join(' ');
}

// Her sorguda güncel yayımlanmış satırdan türetilir. Taslaklar ve eski etiketler saklanmaz.
export function tagPackage(slot) {
  const name = evidenceText(slot.name);
  const ingredients = (slot.ingredients ?? []).map(evidenceText);
  const description = evidenceText([slot.shortDescription, slot.description].join('. '));
  const tags = new Map();
  for (const { label, evidence } of concepts) {
    if (label === 'ekonomik') continue;
    const count = ingredients.filter((value) => evidence.test(value)).length;
    let score = count * 3 + Number(evidence.test(name)) * 2 + Number(evidence.test(description));
    if (label === 'tatlı' && slot.category === 'tatli') score += 3;
    if (score) tags.set(label, score);
  }
  return { tags, name, ingredients: ingredients.join(' '), description };
}

export function matchPackage(slot, filters) {
  const { tags, name, ingredients, description } = tagPackage(slot);
  const strength = (label) => {
    if (tags.has(label)) return tags.get(label);
    if (concepts.some((c) => c.label === label)) return 0;
    const pattern = new RegExp(
      '\\b' + normalize(label) + '(?:li|lu|ler|lar|i|u|si|su|yi|yu|ler[iu]|lar[iu])?\\b',
    );
    return Number(pattern.test(ingredients)) * 3 + Number(pattern.test(name)) * 2 +
      Number(pattern.test(description));
  };
  if (filters.excluded.some(strength)) return { reason: 'negative' };
  const terms = [...filters.keywords, ...filters.wanted.filter((x) => x !== 'ekonomik')];
  const weights = terms.map(strength);
  if (weights.includes(0)) return { reason: 'keywords' };
  return { score: weights.reduce((sum, n) => sum + n, 0) };
}
