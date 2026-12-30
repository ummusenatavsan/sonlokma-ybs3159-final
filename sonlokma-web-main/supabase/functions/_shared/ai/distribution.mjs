import { normalize } from './turkish.mjs';

const hints = [
  ['Gluten içeren tahıllar', /\b(bugday|un|arpa|cavdar|yulaf|simit|borek|pogaca|ekmek|makarna|kek|kruvasan|grissini|acma|pide|bulgur|sandvic|baklava|biskuvi|kurabiye|pizza|tost)\w*/],
  ['Süt', /\b(sut|peynir|yogurt|tereyag|krema|cheesecake)\w*/],
  ['Yumurta', /\b(yumurta|mayonez)\w*/],
  ['Susam', /\b(susam|tahin|simit)\w*/],
  ['Sert kabuklu meyveler', /\b(findik|ceviz|badem|kaju|antep fistig)\w*/],
  ['Yer fıstığı', /\byer fistig\w*/],
  ['Soya', /\b(soya|tofu)\w*/],
  ['Balık', /\b(balik|ton balig|somon|hamsi)\w*/],
  ['Kabuklular', /\b(karides|yengec|istakoz)\w*/],
  ['Yumuşakçalar', /\b(midye|kalamar|ahtapot)\w*/],
  ['Kereviz', /\bkereviz\w*/],
  ['Hardal', /\bhardal\w*/],
  ['Acı bakla', /\baci bakla\w*/],
  ['Sülfitler', /\bsulfit\w*/],
];

function allergenLabels(products) {
  const labels = new Set();
  for (const product of products) {
    const text = normalize([product.name, ...(product.ingredients ?? [])].join(' '));
    for (const [name, pattern] of hints) if (pattern.test(text)) labels.add(name);
    for (const name of product.allergens ?? []) {
      if (typeof name === 'string' && name.trim()) labels.add(name.trim());
    }
  }
  return [...labels];
}

export function allergenNotes(products) {
  const labels = allergenLabels(products);
  return [
    labels.length
      ? 'Kontrol edilecek alerjenler: ' + [...labels].join(', ') + '.'
      : 'İçerik bilgisi alerjenleri belirlemek için yetersiz.',
    'Tarifi, etiketleri ve çapraz temas ihtimalini doğrulayın.',
  ].join('\n');
}

export function parseInventory(text, flexible = false) {
  if (flexible) {
    const parts = text.trim().replace(/[.!]+$/, '').replace(/^elimde\s+/iu, '').replace(/\s+(kald[ıi]|var)$/iu, '')
      .split(/[,;\n]+|\s+ve\s+/iu).map(part => part.trim()).filter(Boolean);
    if (!parts.length || parts.length > 30) return null;
    const rows = new Map();
    for (const part of parts) {
      const excluded = /\s*\(uygun değil\)$/iu;
      const item = part.replace(excluded, '').trim();
      const match = item.match(/^(\d+)\s*(?:(?:adet|tane|dilim|porsiyon)\s+)?(.+)$/iu);
      const suffix = !match && item.match(/^(.+?)\s*[:x×]?\s+(\d+)(?:\s*(?:adet|tane|dilim|porsiyon))?$/iu);
      const name = (match?.[2] || suffix?.[1] || item).trim();
      const amount = Number(match?.[1] || suffix?.[2] || 1);
      if (!/\p{L}/u.test(name) || /[<>@]/.test(name) || name.length > 100 || amount < 1 || amount > 999) return null;
      const key = normalize(name);
      const row = rows.get(key) ?? { key, name, entered: 0, excluded: 0, estimated: false };
      row.entered += amount;
      if (excluded.test(part)) row.excluded += amount;
      else if (!match && !suffix) row.estimated = true;
      rows.set(key, row);
    }
    return [...rows.values()];
  }
  if (/\bve\s+(?:biraz|birkaç|birkaç tane|bir miktar)\b/iu.test(text)) return null;
  const parts = text.trim().replace(/[.!]+$/, '').replace(/\s+kald[ıi]$/iu, '')
    .split(/[,;\n]+|\s+ve\s+(?=\d)/iu).map((x) => x.trim()).filter(Boolean);
  const rows = new Map();
  if (!parts.length || parts.length > 30) return null;
  for (const part of parts) {
    const match =
      /^([1-9]\d{0,2})\s+(?:(?:adet|tane|dilim|porsiyon)\s+)?([^0-9@<>:().]{2,100}?)(?:\s*\((uygun değil)\))?$/iu
        .exec(part);
    if (!match) return null;
    const name = match[2].trim(), key = normalize(name);
    const row = rows.get(key) ?? { key, name, entered: 0, excluded: 0 };
    row.entered += Number(match[1]);
    if (match[3]) row.excluded += Number(match[1]);
    rows.set(key, row);
  }
  return [...rows.values()];
}

export function tallyDistribution(rows, groups) {
  const usage = new Map(rows.map((row) => [row.key, 0]));
  let packages = 0;
  for (const group of groups) {
    if (!Number.isInteger(group.count) || group.count < 1 || group.count > 30000 || !group.lines.length) {
      return null;
    }
    packages += group.count;
    const seen = new Set();
    for (const line of group.lines) {
      if (
        !usage.has(line.key) || seen.has(line.key) ||
        !Number.isInteger(line.units) || line.units < 1 || line.units > 30000
      ) return null;
      seen.add(line.key);
      usage.set(line.key, usage.get(line.key) + group.count * line.units);
    }
  }
  let entered = 0, distributed = 0;
  const ledger = [];
  for (const row of rows) {
    const used = usage.get(row.key);
    if (used > row.eligible) return null;
    entered += row.entered;
    distributed += used;
    ledger.push({ ...row, distributed: used, remaining: row.entered - used });
  }
  return {
    ledger,
    entered,
    distributed,
    remaining: entered - distributed,
    packages,
    types: groups.length,
    percent: entered ? Math.round(1000 * distributed / entered) / 10 : 0,
  };
}

export function distribute(text, slots, now, reviewedGroups, flexible = false) {
  const parsed = parseInventory(text, flexible);
  if (!parsed) return { status: 'clarify', reason: 'inventory' };
  const rows = parsed.map((row) => {
    const matches = slots.filter((slot) => normalize(slot.name) === row.key && Date.parse(slot.endsAt) > now);
    const slot = matches.length === 1 ? matches[0] : null;
    const recorded = slot && Number.isInteger(slot.available) && slot.available >= 0 &&
      Number.isInteger(slot.unitPriceKurus) && slot.unitPriceKurus >= 0 &&
      Date.parse(slot.startsAt) < Date.parse(slot.endsAt);
    if (flexible && !recorded && !matches.length) {
      const reasons = [];
      if (row.excluded) reasons.push('İşletme tarafından uygun bulunmadı.');
      if (row.estimated) reasons.push('Öneri için bir adet kullanıldı. Paket sayısını doğrula.');
      return { ...row, eligible: row.entered - row.excluded, reasons,
        product: { name: row.name, manual: true } };
    }
    const eligible = recorded ? Math.min(row.entered - row.excluded, slot.available) : 0;
    const reasons = [];
    if (row.excluded) reasons.push('İşletme tarafından uygun bulunmadı.');
    if (row.entered > row.excluded && !recorded) {
      reasons.push(
        matches.length > 1
          ? 'Birden fazla teslim kaydı var. Ürün için tek bir teslim kaydı belirlenmeli.'
          : 'Eşleşen güncel ürün ve stok kaydı bulunamadı.',
      );
    }
    if (recorded && row.entered - row.excluded > eligible) {
      reasons.push('Kayıtlı stok girilen miktarı karşılamıyor.');
    }
    return { ...row, eligible, reasons, product: recorded ? slot : null };
  });
  const index = new Map(rows.map((row) => [row.key, row]));
  const groups = [];
  if (reviewedGroups) {
    for (const row of rows) {
      if (!row.estimated || !row.product?.manual) continue;
      const requested = reviewedGroups.reduce((sum, group) => sum + group.count *
        (group.lines.find(line => line.key === row.key)?.units ?? 0), 0);
      row.eligible = Math.max(row.eligible, requested);
      row.entered = row.eligible + row.excluded;
    }
    if (!tallyDistribution(rows, reviewedGroups)) return { status: 'unavailable' };
    groups.push(...reviewedGroups);
  } else {
    const available = rows.map((row) => ({ ...row, left: row.eligible }));
    while (available.some((row) => row.left)) {
      const compatible = [];
      let start = now, end = Infinity;
      for (const row of available.filter((row) => row.left > 0)) {
        if (row.product.manual) { compatible.push(row); continue; }
        const from = Math.max(start, Date.parse(row.product.startsAt)),
          until = Math.min(end, Date.parse(row.product.endsAt));
        if (from >= until) continue;
        compatible.push(row);
        start = from;
        end = until;
      }
      if (!compatible.length) break;
      const count = Math.min(...compatible.map((row) => row.left));
      for (const row of compatible) row.left -= count;
      groups.push({ count, lines: compatible.map(({ key }) => ({ key, units: 1 })) });
    }
  }
  const result = [];
  for (const group of groups) {
    const products = group.lines.map((line) => index.get(line.key).product);
    const recorded = products.filter(p => !p.manual);
    const start = Math.max(now, ...recorded.map((p) => Date.parse(p.startsAt)));
    const end = Math.min(...recorded.map((p) => Date.parse(p.endsAt)));
    if (start >= end) return { status: 'unavailable', reason: 'pickup' };
    result.push({
      ...group,
      priceKurus: recorded.length !== products.length ? null : group.lines.reduce((price, line, i) => price + line.units * products[i].unitPriceKurus, 0),
      allergens: allergenNotes(products),
      startsAt: recorded.length ? new Date(start).toISOString() : null,
      endsAt: recorded.length ? new Date(end).toISOString() : null,
    });
  }
  const publicRows = rows.map(({ key, name, entered, excluded, eligible, reasons, estimated, product }) =>
    ({ key, name, entered, excluded, eligible, reasons,
      ...(flexible && product ? {
        labels: allergenLabels([product]), unitPriceKurus: product.unitPriceKurus ?? null,
        ...(estimated && product.manual ? { estimated: true } : {}),
      } : {}),
    })
  );
  const summary = tallyDistribution(publicRows, result);
  if (!summary) return { status: 'unavailable' };
  return { status: 'distribution', groups: result, rows: publicRows, summary };
}
