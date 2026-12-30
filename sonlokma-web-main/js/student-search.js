import { watchAvailability } from './orders.js';

const category = { firin: 'Fırın', ogun: 'Öğün', tatli: 'Tatlı' };
const money = cents => (cents / 100).toLocaleString('tr-TR') + ' TL';
const when = iso => new Date(iso).toLocaleString('tr-TR', {
  timeZone: 'Europe/Istanbul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
});
const messages = {
  rights: 'Paket hakkın kontrol edilemedi. Lütfen yeniden dene.',
  daily: 'Günlük paket hakkın doldu. Türkiye saatiyle 00.00’da yenilenecek.',
  weekly: 'Haftalık paket hakkın doldu. Pazartesi günü saat 00.00’da yenilenecek.',
  preference: 'Bu tercih için doğrulanmış içerik ve çapraz temas bilgisi bulunmuyor. İşletmeden bilgi alabilirsin.',
  pickup: 'Teslim saatini 18.30 veya 18.00–20.00 şeklinde yaz.',
  quantity: 'Tek bir paket adedi belirt.',
  limits: 'Paket adedini 1 ile 20 arasında, bütçeni TL cinsinden yaz.',
  budget: 'Tek bir üst sınır belirt. Örneğin 150 TL’ye kadar.',
  category: 'Tek bir kategori seç. Fırın, öğün veya tatlı deneyebilirsin.',
  catalog_limit: 'Şu an tüm paketler kontrol edilemedi. Lütfen daha sonra tekrar dene.',
};
const reasons = {
  negative: 'istemediğin yiyecekler',
  shop_limit: 'işletme başına günlük paket sınırı',
  category: 'kategori', keywords: 'yiyecek tercihi', pickup: 'teslim saati',
  stock: 'stok', budget: 'toplam bütçe', price: 'fiyat',
};
function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function preferences(f, tags = []) {
  const labels = [category[f.category], ...tags.filter(tag => tag !== category[f.category]?.toLocaleLowerCase('tr-TR')),
    ...f.keywords, (f.quantity ?? 1) + ' paket'];
  if (f.max_budget != null) labels.push('En fazla ' + money(f.max_budget));
  if (f.pickup_from) {
    const exact = Date.parse(f.pickup_until) - Date.parse(f.pickup_from) === 60000;
    labels.push(when(f.pickup_from) + (exact ? '' : f.pickup_until ? ' – ' + when(f.pickup_until) : ' ve sonrası'));
  }
  return labels.filter(Boolean).map(label => node('span', label));
}

// Mevcut sipariş ekranı yalnızca web kataloğundaki ürünleri kabul eder.
function checkout(item, [products, shops]) {
  const matches = products.filter(p => p.ad === item.name && Math.round(p.fiyat * 100) === item.unitPriceKurus &&
    shops.some(s => s.id === p.isletmeId && s.ad === item.businessName && s.urunIdleri.includes(p.id)));
  if (matches.length !== 1) return {};
  const product = matches[0];
  const shop = shops.find(s => s.id === product.isletmeId);
  const time = Date.parse(item.pickupAt);
  if (!window.validPickupTime(time, window.pickupWindow(product, shop))) return { product };
  const params = new URLSearchParams({ urun: product.id, adet: item.quantity, teslim: item.pickupAt });
  return { product, url: 'paket.html?' + params + '#paket-ayirt' };
}

export function initStudentSearch(client) {
  const form = document.querySelector('#student-search');
  const field = form.querySelector('textarea');
  const submit = form.querySelector('[type=submit]');
  const reset = form.querySelector('[type=reset]');
  const status = document.querySelector('#assistant-status');
  const filters = document.querySelector('#assistant-filters');
  const results = document.querySelector('#assistant-results');
  let revision = 0;
  let displayed = [];
  watchAvailability(async () => {
    const current = revision;
    const { data, error } = await client.rpc('ai_context_v1', {
      task: 'package-recommendation', requested_units: displayed[0].item.quantity,
    });
    if (error || !Array.isArray(data?.slots)) return { current, slots: [] };
    return { current, slots: data.slots };
  }, snapshot => {
    if (snapshot?.current !== revision) return;
    const before = displayed.length;
    displayed = displayed.filter(({ card, item }) => {
      if (snapshot.slots.some(s => s.slotId === item.slotId && s.sufficient &&
        s.productId === item.productId && s.unitPriceKurus === item.unitPriceKurus)) return true;
      card.remove();
      return false;
    });
    if (before !== displayed.length) {
      results.hidden = !displayed.length;
      status.textContent = displayed.length ? displayed.length + ' seçenek hâlâ müsait.'
        : 'Bu seçenekler artık müsait değil. Yeniden öneri alabilirsin.';
    }
  }, () => displayed.length > 0 && !results.hidden && !form.closest('[hidden]'));
  function clear() {
    revision++;
    displayed = [];
    field.setCustomValidity('');
    filters.hidden = results.hidden = reset.hidden = true;
    filters.replaceChildren();
    results.replaceChildren();
    status.textContent = '';
    submit.disabled = false;
    results.removeAttribute('aria-busy');
  }
  form.onreset = () => { clear(); field.focus(); };
  field.oninput = clear;
  for (const choice of form.querySelectorAll('.finder-examples button')) {
    choice.onclick = () => { clear(); field.value = choice.textContent; field.focus(); };
  }
  async function search(text) {
    const { data, error } = await client.functions.invoke('sonlokma-ai', {
      body: { task: 'natural-language-search', text, language: 'tr' },
    });
    if (error || data?.version !== 1 || !['eligible', 'empty', 'manual', 'clarify'].includes(data.status)) throw Error();
    return data;
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const text = field.value.trim();
    if (!text) {
      field.setCustomValidity('Aradığın paketi tarif et.');
      field.reportValidity();
      return;
    }
    clear();
    const current = revision;
    submit.disabled = true;
    reset.hidden = false;
    status.textContent = 'Paketler, fiyatlar ve teslim saatleri kontrol ediliyor…';
    results.setAttribute('aria-busy', 'true');
    try {
      const [data, catalog] = await Promise.all([search(text), window.loadSonLokmaCatalog()]);
      if (current !== revision) return;
      if (!data.candidates) {
        status.textContent = data.reason === 'quota' ? 'Bu siparişte en fazla ' + data.maximum + ' paket alabilirsin.'
          : messages[data.reason] || 'Bir yiyecek, kategori, bütçe veya teslim saati belirt.';
        return;
      }
      const f = data.filters;
      filters.replaceChildren(node('strong', 'Tercihlerin'), ...preferences(f, data.preferences));
      filters.hidden = false;
      const alternative = !data.candidates.length;
      const key = alternative ? 'alternatives' : 'candidates';
      const items = data[key];
      const excluded = [...new Set(data.excluded.map(x => reasons[x.reason]).filter(Boolean))];
      status.textContent = !alternative ? 'Tercihlerine uyan ' + items.length + ' seçenek bulundu.'
        : excluded.length ? 'Tam eşleşme bulunamadı. Eşleşmeyen ölçütler arasında ' + excluded.join(', ') + ' var.'
        : 'Şu anda teslim alınabilecek yayımlanmış paket bulunmuyor.';
      if (!items.length) return;
      if (alternative) results.append(node('h2', 'Diğer yiyecek seçenekleri'),
        node('p', 'Bu paketlerin içeriği veya kategorisi farklı. Adet, bütçe ve saat sınırların korundu.'));
      const grid = node('div', '', 'finder-grid');
      results.append(grid);
      for (const item of items) {
        const { product, url } = checkout(item, catalog);
        const card = node('article', '', 'student-card finder-card');
        const photo = node('img');
        photo.alt = '';
        photo.loading = 'lazy';
        photo.src = product?.gorsel || (/^assets\/image\/urunler\/[\w.-]+\.(webp|png|jpe?g)$/i.test(item.image)
          ? item.image : 'assets/image/logo/SonLokma_Yazisiz.png');
        const details = node('div', '', 'finder-details');
        const terms = [...f.keywords, ...(data.preferences ?? []).filter(tag => !tag.endsWith(' hariç'))];
        const why = [!alternative && terms.length ? 'Tercihinle eşleşiyor (' + terms.join(', ') + ')'
          : category[item.category] + ' paketi', item.quantity + ' paket stokta var'];
        if (f.max_budget != null) why.push('toplam tutar bütçene uygun');
        const total = node('strong', money(item.totalKurus), 'finder-price');
        if (item.quantity > 1) total.append(node('small', item.quantity + ' × ' + money(item.unitPriceKurus)));
        details.append(node('small', item.businessName), node('h3', item.name),
          node('p', why.join(' · ') + '.'), node('strong', 'Teslim · ' + when(item.pickupAt)), total);
        if (url) {
          const reserve = node('button', 'Paket Ayırt', 'button button--primary');
          reserve.type = 'button';
          reserve.onclick = async () => {
            reserve.disabled = true;
            reserve.textContent = 'Kontrol ediliyor…';
            try {
              const fresh = await search(text);
              if (revision !== current) return;
              const match = fresh[key]?.find(x => x.slotId === item.slotId && x.productId === item.productId &&
                x.totalKurus === item.totalKurus && x.businessId === item.businessId);
              const destination = match && checkout(match, catalog).url;
              if (destination) location.assign(destination);
              else reserve.replaceWith(node('p', 'Paket veya teslim saati değişti. Yeniden öneri al.'));
            } catch {
              reserve.disabled = false;
              reserve.textContent = 'Tekrar Kontrol Et';
              status.textContent = 'Müsaitlik doğrulanamadı.';
            }
          };
          details.append(reserve);
        } else details.append(node('p', 'Bu seçenek henüz sipariş ekranında mevcut değil.'));
        card.append(photo, details);
        grid.append(card);
        displayed.push({ card, item });
      }
      results.hidden = false;
    } catch {
      if (current === revision) status.textContent = 'Paketler kontrol edilemedi. Lütfen tekrar dene.';
    } finally {
      if (current === revision) {
        submit.disabled = false;
        results.removeAttribute('aria-busy');
      }
    }
  };
}
