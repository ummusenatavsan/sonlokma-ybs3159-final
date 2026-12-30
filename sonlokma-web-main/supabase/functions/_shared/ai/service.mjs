import { reviewSummary } from './reviews.mjs';
import { normalize, parseDraftText, parseSearch } from './turkish.mjs';
import { distribute } from './distribution.mjs';
import { matchPackage } from './semantics.mjs';

// Ham kullanıcı metni, kayıt kimlikleri ve katalog metni sağlayıcı sınırını geçmez.
const roles = new Map([
  ['package-generation', 'business'],
  ['package-recommendation', 'student'],
  ['natural-language-search', 'student'],
  ['review-analysis', 'business'],
  ['support-analysis', 'student'],
]);
const categories = ['firin', 'ogun', 'tatli'];
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const integer = (n, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
const keys = (obj, allowed) =>
  obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).every((k) => allowed.includes(k));
export class InvalidInput extends Error {}
function requireInput(valid) {
  if (!valid) throw new InvalidInput();
}

export function parseMinutes(value) {
  const match = typeof value === 'string' && /^(\d{1,2})[:.](\d{1,2})$/.exec(value.trim());
  return match && +match[1] < 24 && +match[2] < 60 ? +match[1] * 60 + +match[2] : -1;
}

export function contextArgs(input) {
  requireInput(roles.has(input?.task));
  const { task, quantity, items, text, pickup, date, maxBudgetKurus, category } = input;
  if (task === 'package-generation') {
    if (text !== undefined) {
      const ids = input.slotIds ?? [];
      requireInput(
        keys(input, ['task', 'text', 'slotIds']) && typeof text === 'string' && text.trim() &&
          text.length <= 1000 && Array.isArray(ids) && ids.length <= 20 && ids.every((id) =>
            typeof id === 'string' && uuid.test(id)
          ) &&
          new Set(ids).size === ids.length,
      );
      return { task, selected_slots: input.slotIds === undefined ? null : ids };
    }
    requireInput(
      keys(input, ['task', 'quantity', 'items']) && Array.isArray(items) && items.length <= 20 &&
        (quantity == null || integer(quantity, 1)),
    );
    const ids = new Set();
    for (const line of items) {
      requireInput(
        keys(line, ['slotId', 'units']) && typeof line.slotId === 'string' && uuid.test(line.slotId) &&
          !ids.has(line.slotId) && (line.units == null || integer(line.units, 1)),
      );
      ids.add(line.slotId);
    }
    return { task, selected_slots: [...ids] };
  }
  if (task === 'package-recommendation') {
    requireInput(
      keys(input, ['task', 'quantity', 'maxBudgetKurus', 'date', 'pickup', 'category']) &&
        (quantity === undefined || integer(quantity, 1, 20)) &&
        (maxBudgetKurus == null || integer(maxBudgetKurus, 0, 10000000)) &&
        (category == null || categories.includes(category)) &&
        (pickup == null && date == null || parseMinutes(pickup) >= 0 && typeof date === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
            new Date(date).toISOString().slice(0, 10) === date),
    );
    return { task, requested_units: quantity ?? 1 };
  }
  if (task === 'support-analysis') {
    requireInput(
      keys(input, ['task', 'text']) && typeof text === 'string' && text.trim() && text.length <= 1000,
    );
  } else requireInput(keys(input, ['task']));
  return { task };
}

function validSlot(s) {
  return categories.includes(s.category) && integer(s.unitPriceKurus) &&
    Date.parse(s.startsAt) < Date.parse(s.endsAt);
}

function draft(input, slots) {
  if (!input.items.length) return { status: 'clarify', reason: 'items' };
  if (!input.quantity || input.items.some((i) => !i.units)) {
    return { status: 'clarify', reason: 'quantity' };
  }
  const lines = [];
  let unitPriceKurus = 0, capacity = Infinity, start = 0, end = Infinity;
  for (const { slotId, units } of input.items) {
    const s = slots.find((row) => row.slotId === slotId);
    if (!s || !validSlot(s) || !integer(s.available)) return { status: 'unavailable' };
    capacity = Math.min(capacity, Math.floor(s.available / units));
    unitPriceKurus += units * s.unitPriceKurus;
    start = Math.max(start, Date.parse(s.startsAt));
    end = Math.min(end, Date.parse(s.endsAt));
    if (lines.some((line) => line.productId === s.productId)) {
      return { status: 'unavailable', reason: 'items' };
    }
    lines.push({
      slotId,
      productId: s.productId,
      units,
      category: s.category,
      name: s.name,
      available: s.available,
      image: s.image ?? null,
    });
  }
  if (end <= start) return { status: 'unavailable', reason: 'pickup' };
  if (input.quantity > capacity) return { status: 'unavailable', reason: 'stock', capacity };
  const totalKurus = input.quantity * unitPriceKurus;
  requireInput(integer(totalKurus));
  return {
    status: 'draft',
    lines,
    quantity: input.quantity,
    capacity,
    unitPriceKurus,
    totalKurus,
    startsAt: new Date(start).toISOString(),
    endsAt: new Date(end).toISOString(),
  };
}

function recommend(input, slots, now, filters, rights) {
  if (slots.length > 100) return { status: 'manual', reason: 'catalog_limit' };
  const quantity = input.quantity ?? 1;
  if (!rights?.personal || !rights.shops ||
    ![rights.perOrder, rights.perShop, rights.day, rights.week, ...Object.values(rights.shops)]
      .every(n => integer(n))) return { status: 'manual', reason: 'rights' };
  const maximum = Math.min(rights.perOrder, rights.perShop, rights.day, rights.week);
  if (quantity > maximum) {
    return { status: 'manual', reason: rights.week === 0 ? 'weekly' : maximum === 0 ? 'daily' : 'quota', maximum };
  }
  const at = input.pickup == null
    ? null
    : Date.parse(input.date + 'T00:00:00+03:00') + parseMinutes(input.pickup) * 60000;
  const candidates = [], excluded = [];
  const scores = new Map();
  const earliest = filters?.pickup_from ? Date.parse(filters.pickup_from) : now;
  const latest = filters?.pickup_until ? Date.parse(filters.pickup_until) : Infinity;
  for (const s of slots) {
    if (!validSlot(s)) continue;
    const totalKurus = s.unitPriceKurus * quantity;
    const from = Date.parse(s.startsAt), until = Date.parse(s.endsAt);
    const pickup = at ?? Math.ceil(Math.max(from, earliest, now) / 60000) * 60000;
    const match = filters ? matchPackage(s, filters) : {};
    const reason = quantity > rights.perShop - (rights.shops[s.businessId] ?? 0)
      ? 'shop_limit'
      : !integer(totalKurus)
      ? 'price'
      : input.category && input.category !== s.category
      ? 'category'
      : input.maxBudgetKurus != null && totalKurus > input.maxBudgetKurus
      ? 'budget'
      : pickup > until || pickup >= latest ||
          at != null && (at < now || at < from || at > until)
      ? 'pickup'
      : match.reason
      ? match.reason
      : s.sufficient !== true
      ? 'stock'
      : null;
    if (reason) excluded.push({ slotId: s.slotId, reason });
    else {
      scores.set(s.slotId, match.score);
      candidates.push({
        slotId: s.slotId,
        productId: s.productId,
        name: s.name,
        category: s.category,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        unitPriceKurus: s.unitPriceKurus,
        quantity,
        totalKurus,
        pickupAt: new Date(pickup).toISOString(),
        businessName: s.businessName,
        businessId: s.businessId,
        image: s.image,
      });
    }
  }
  if (filters?.sort_by === 'price_asc') candidates.sort((a, b) => a.totalKurus - b.totalKurus);
  if (filters?.sort_by === 'relevance') {
    candidates.sort((a,b) => scores.get(b.slotId) - scores.get(a.slotId) ||
      a.totalKurus - b.totalKurus || a.pickupAt.localeCompare(b.pickupAt));
  }
  if (filters?.sort_by === 'pickup_asc') {
    candidates.sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt));
  }
  return { status: candidates.length ? 'eligible' : 'empty', candidates, excluded };
}

const support = [
  ['password', /sifre|parola/, 'Giriş ekranındaki “Şifremi Unuttum” seçeneğini kullan.'],
  ['verification', /belge|ogrenci onay|dogrulama/, 'Öğrenci panelinden başvuru durumunu kontrol et.'],
  ['pickup', /teslim|siparis/, 'Siparişlerim bölümünden teslim bilgilerini kontrol et.'],
  ['badge', /rozet|kupon/, 'Rozetlerim bölümünden ilerlemeni kontrol et.'],
];

// Her paket, kaç teslim aralığı bulunursa bulunsun yalnızca bir kez sayılır.
function categoryMedian(ctx, category, now) {
  if (!category || !ctx.businessId) return null;
  const unique = new Map();
  for (const slot of ctx.slots) {
    if (slot.businessId !== ctx.businessId || slot.category !== category || !slot.productId ||
        !(Date.parse(slot.endsAt) > now) || !Number.isSafeInteger(slot.unitPriceKurus) || slot.unitPriceKurus < 0) continue;
    unique.set(slot.productId, slot.unitPriceKurus);
  }
  const prices = [...unique.values()].sort((a, b) => a - b);
  if (!prices.length) return null;
  const mid = Math.floor(prices.length / 2);
  return prices.length % 2 ? prices[mid] : Math.round((prices[mid - 1] + prices[mid]) / 2);
}

export async function analyze(input, loadContext, select, now = Date.now()) {
  if (input?.task === 'package-distribution') {
    const { text, groups } = input;
    requireInput(
      keys(input, ['task', 'text', 'groups', 'flexible', 'category']) && (input.flexible === undefined || input.flexible === true) &&
        (input.category === undefined || ['firin', 'tatli', 'ogun'].includes(input.category)) && typeof text === 'string' &&
        text.trim() && text.length <= 1000 && (groups === undefined || Array.isArray(groups) &&
            groups.length <= 30 && groups.every((group) =>
              keys(group, ['count', 'lines']) &&
              Array.isArray(group.lines) && group.lines.length > 0 && group.lines.length <= 30 &&
              group.lines.every((line) => keys(line, ['key', 'units']) && typeof line.key === 'string')
            )),
    );
    const ctx = await loadContext({ task: 'package-generation', selected_slots: null });
    if (ctx?.role !== 'business') return { status: 'forbidden' };
    if (ctx.slots.length > 100) return { status: 'manual', reason: 'catalog_limit' };
    const result = distribute(text, ctx.slots, now, groups, input.flexible);
    if (input.flexible && result.status === 'distribution') {
      result.medianKurus = categoryMedian(ctx, input.category, now);
      for (const group of result.groups) {
        if (group.priceKurus == null) group.priceKurus = result.medianKurus;
      }
    }
    return { ...result, businessId: ctx.businessId };
  }
  if (input?.task === 'natural-language-search') {
    requireInput(
      keys(input, ['task', 'text', 'language']) &&
        ['tr', 'tr-TR'].includes(input.language ?? 'tr') && typeof input.text === 'string' &&
        input.text.trim() && input.text.length <= 1000,
    );
    const parsed = parseSearch(input.text, now);
    const { filters } = parsed;
    const query = {
      task: 'package-recommendation',
      category: parsed.explicitCategory ? filters?.category : null,
      quantity: filters?.quantity ?? 1,
      maxBudgetKurus: filters?.max_budget,
    };
    const ctx = await loadContext(
      parsed.status === 'search' ? contextArgs(query) : { task: 'support-analysis' },
    );
    if (ctx?.role !== 'student') return { status: 'forbidden' };
    if (parsed.status !== 'search') return parsed;
    const semantic = { ...filters, wanted: parsed.wanted, excluded: parsed.excluded };
    const result = recommend(query, ctx.slots, now, semantic, ctx.rights);
    const alternatives = result.status === 'empty' && (query.category || filters.keywords.length || parsed.wanted.length)
      ? recommend({ ...query, category: null }, ctx.slots, now, {
        ...semantic, wanted: [], keywords: [], sort_by: filters.sort_by === 'pickup_asc' ? 'pickup_asc' : 'price_asc',
      }, ctx.rights).candidates
      : [];
    return {
      ...result,
      alternatives,
      preferences: [...parsed.wanted, ...parsed.excluded.map(label => label + ' hariç')],
      filters,
      requiresConfirmation: filters.intent === 'order_request',
    };
  }
  const args = contextArgs(input);
  const ctx = await loadContext(args);
  if (ctx?.role !== roles.get(input.task)) return { status: 'forbidden' };
  let result, signals;
  switch (input.task) {
    case 'package-generation': {
      if (ctx.slots.length > 100) return { status: 'manual', reason: 'catalog_limit' };
      const slots = args.selected_slots === null
        ? ctx.slots
        : ctx.slots.filter((slot) => args.selected_slots.includes(slot.slotId));
      const lines = input.text === undefined ? input : parseDraftText(input.text, slots);
      result = lines.status === 'clarify' ? lines : draft(lines, slots);
      if (result.status === 'draft') result.businessId = ctx.businessId;
      signals = result.lines?.map((line) => line.category);
      break;
    }
    case 'package-recommendation':
      result = recommend(input, ctx.slots, now, null, ctx.rights);
      signals = result.candidates?.map((c) => c.category);
      break;
    case 'review-analysis':
      result = reviewSummary(ctx);
      signals = result.improvements?.map((i) => i.topic);
      break;
    case 'support-analysis': {
      const normalized = normalize(input.text);
      const matches = support.filter(([, pattern]) => pattern.test(normalized));
      signals = matches.map(([topic]) => topic);
      result = matches.length
        ? { status: 'guidance', answers: matches.map(([topic, , answer]) => ({ topic, answer })) }
        : { status: 'manual', reason: 'contact' };
      break;
    }
  }
  // İndeks yalnızca sunum önerisidir. Tutar, stok, eylem veya kimlik üretemez.
  const suggestion = signals?.length && select ? await select(input.task, signals) : null;
  if (!integer(suggestion) || suggestion >= signals?.length) return result;
  if (input.task === 'package-recommendation') {
    const candidate = result.candidates[suggestion];
    result.recommendation = {
      slotId: candidate.slotId,
      productId: candidate.productId,
      reason: 'Seçilen filtrelere uygun ve istenen adet için stok mevcut.',
      startsAt: candidate.startsAt,
      endsAt: candidate.endsAt,
    };
  }
  return { ...result, suggestedIndex: suggestion };
}
