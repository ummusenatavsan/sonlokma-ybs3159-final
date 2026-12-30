const format = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const imageTypes = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function checkPackageImage(file) {
  if (!Object.hasOwn(imageTypes, file.type) || !file.size || file.size > 5 * 1024 * 1024) return false;
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...values) => values.every((v, i) => b[i] === v);
  return file.type === 'image/jpeg'
    ? starts(255, 216, 255)
    : file.type === 'image/png'
    ? starts(137, 80, 78, 71, 13, 10, 26, 10)
    : starts(82, 73, 70, 70) && b.slice(8, 12).join() === '87,69,66,80';
}

const requestGroup = ({ count, lines }) => ({ count, lines });
const forbiddenAllergenClaim = /alerjensiz|alerjen\s+(?:yok(?:tur)?|içermez)|çapraz temas\s+yok/i;
const cardFields = (form) =>
  Object.fromEntries([...form.querySelectorAll('[name]')].map((el) => [el.name, el]));
export function initBusinessPackageBatch(shell, client, business) {
  const view = shell.querySelector('[data-business-view="ai-paket-olustur"]');
  const form = view.querySelector('form');
  const status = view.querySelector('#business-batch-status');
  const results = view.querySelector('.business-batch-results');
  const globalFeedback = view.querySelector('[data-batch-feedback]');
  const approveAll = view.querySelector('[data-batch-approve]');
  const cards = view.querySelector('[data-batch-cards]');
  const state = { text: '', rows: [], groups: [], active: true, busy: false };
  const node = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  const setBusy = (value) => {
    state.busy = value;
    form.querySelector('button').disabled = value;
    form.elements.inventory.readOnly = value;
    form.elements.safety.disabled = value;
    renderControls();
  };

  async function distribute(text, groups) {
    const { data, error } = await client.functions.invoke('sonlokma-ai', {
      body: { task: 'package-distribution', flexible: true, category: business.category?.slug, text, ...(groups ? { groups: groups.map(requestGroup) } : {}) },
    });
    if (error || data?.version !== 1) throw Error('service');
    if (
      data.status === 'distribution' && (data.businessId !== business.id || !Array.isArray(data.rows) ||
        !Array.isArray(data.groups))
    ) throw Error('invalid_response');
    return data;
  }

  function renderSummary() {
    const usage = new Map(state.rows.map(({ key }) => [key, 0]));
    for (const group of state.groups) {
      for (const line of group.lines) {
        usage.set(line.key, usage.get(line.key) + line.units * group.count);
      }
    }
    for (const row of state.rows) {
      if (row.estimated) row.entered = row.eligible = Math.max(1, usage.get(row.key));
    }
    const entered = state.rows.reduce((n, r) => n + r.entered, 0);
    const distributed = [...usage.values()].reduce((a, b) => a + b, 0);
    const shortage = state.rows.some(row => usage.get(row.key) > row.eligible);
    state.shortage = shortage;
    const metrics = [
      ['Toplam ürün', entered],
      ['Paket adedi', state.groups.reduce((n, g) => n + g.count, 0)],
      ['Paket türü', state.groups.length],
      ['Dağıtılan ürün', distributed],
      ['Kalan ürün', state.rows.reduce((sum, row) => sum + Math.max(0, row.entered - usage.get(row.key)), 0)],
      ['Dağılım', shortage ? 'Stok yetersiz' : '%' + format.format(entered ? 100 * distributed / entered : 0)],
    ];
    view.querySelector('[data-batch-metrics]').replaceChildren(...metrics.map(([label, value]) => {
      const cell = node('div', '');
      cell.append(node('dt', label), node('dd', typeof value === 'number' ? format.format(value) : value));
      return cell;
    }));
    const ledger = state.rows.map((row) => {
      const used = usage.get(row.key);
      const reasons = [...row.reasons];
      if (row.eligible < used) reasons.push('Bu ürün için paket adedini veya paket başına miktarı azalt.');
      if (row.eligible > used) reasons.push('Bu miktar mevcut taslaklara dağıtılmadı.');
      const li = node('li', '');
      li.append(
        node('strong', row.name),
        node(
          'span',
          format.format(row.entered) + ' girildi · ' + format.format(used) +
            ' dağıtıldı · ' + format.format(Math.max(0, row.entered - used)) + ' kaldı',
        ),
      );
      if (reasons.length) li.append(node('small', reasons.join(' ')));
      return li;
    });
    view.querySelector('[data-batch-ledger]').replaceChildren(...ledger);
    if (ledger.some((li) => li.querySelector('small'))) {
      view.querySelector('.business-batch-ledger').open = true;
    }
    renderControls();
  }

  const clock = date => new Date(Date.parse(date) + 3 * 3600000).toISOString().slice(0, 16);
  const timestamp = value => Date.parse(value + ':00+03:00');
  const rowFor = key => state.rows.find(row => row.key === key);
  const ingredients = group => group.lines.map(line => line.units + ' × ' + rowFor(line.key).name);
  const link = view.querySelector('[data-offers-link]');

  function ready(group) {
    return !state.shortage && !group.approved && group.check.checked;
  }

  function renderControls() {
    const changed = state.text !== form.elements.inventory.value.trim() || !form.elements.safety.checked;
    approveAll.disabled = changed || state.busy || !state.groups.some(ready);
    for (const group of state.groups) {
      const disabled = state.busy || group.approved;
      group.card.querySelector('[data-package-approve]').disabled = changed || disabled || !ready(group);
      for (const el of group.card.querySelectorAll('fieldset, [data-package-delete], [data-image-remove], input[type=file], [data-allergen-check]')) {
        el.disabled = disabled;
      }
    }
    if (changed && state.groups.length) globalFeedback.textContent = 'Ürünleri değiştirdiysen yeniden öneri al ve gıda güvenliği kontrolünü doğrula.';
  }

  function header(group) {
    group.card.querySelector('[data-package-title]').textContent = group.fields.name.value;
    group.card.querySelector('[data-package-count]').textContent = format.format(group.count) + ' paket' +
      (group.approved ? ' · Fırsatlar’a eklendi' : '');
  }

  async function imageChange(group, input) {
    const file = input.files[0];
    input.value = '';
    if (!file || state.busy || group.approved) return;
    setBusy(true);
    let bitmap;
    try {
      if (!await checkPackageImage(file)) throw Error();
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 960 / bitmap.width, 960 / bitmap.height);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let preview = canvas.toDataURL('image/jpeg', 0.86);
      if (preview.length > 699000) preview = canvas.toDataURL('image/jpeg', 0.65);
      if (!preview.startsWith('data:image/jpeg;base64,') || preview.length > 699000) throw Error();
      if (!state.active) return;
      group.photo = preview.split(',')[1];
      const image = group.card.querySelector('img');
      image.src = preview;
      image.hidden = false;
      group.card.querySelector('[data-image-remove]').hidden = false;
      group.note.textContent = 'Görsel hazır. Paketi eklediğinde Fırsatlar’da görünecek.';
    } catch {
      group.note.textContent = 'En fazla 5 MB boyutunda geçerli bir JPG, PNG veya WebP seç.';
    } finally {
      bitmap?.close();
      if (state.active) setBusy(false);
    }
  }

  function addCard(data) {
    const card = view.querySelector('[data-batch-card]').content.firstElementChild.cloneNode(true);
    const fieldset = card.querySelector('fieldset'), fields = cardFields(fieldset);
    const group = {
      ...data, card, fields, requestId: crypto.randomUUID(),
      check: card.querySelector('[data-allergen-check]'),
      note: card.querySelector('[data-package-feedback]'),
    };
    const names = data.lines.map(line => rowFor(line.key).name);
    const label = names.slice(0, 2).join(' ve ');
    fields.name.value = (label[0].toLocaleUpperCase('tr-TR') + label.slice(1)).slice(0, 110) + ' paketi';
    fields.category.value = business.category?.name ?? '';
    fields.count.value = data.count;

    fields.description.value = ingredients(group).join(', ').slice(0, 500);
    const priceSource = card.querySelector('[data-price-source]');
    const allergenHint = card.querySelector('[data-allergen-hint]');
    let customPrice = false, customAllergens = false;
    function suggestFields() {
      const rows = group.lines.map(line => rowFor(line.key));
      if (!customPrice) {
        const priced = rows.length && rows.every(row => Number.isSafeInteger(row.unitPriceKurus));
        const amount = priced
          ? group.lines.reduce((sum, line, index) => sum + rows[index].unitPriceKurus * line.units, 0)
          : rows.length ? state.medianKurus : null;
        fields.price.value = amount == null ? '' : (amount / 100).toFixed(2);
        priceSource.textContent = amount == null ? 'Kayıtlı fiyat bulunamadı. Fiyat gir.'
          : priced ? 'Kayıtlı ürün fiyatlarının toplamı.' : 'İşletmenin bu kategorideki ortanca paket fiyatı.';
      }
      if (!customAllergens) {
        const labels = [...new Set(rows.flatMap(row => row.labels ?? []))];
        fields.allergens.value = labels.length ? labels.join(', ') : 'Ürün adından belirlenemedi.';
      }
      allergenHint.textContent = customAllergens
        ? 'İçeriği değiştirdin. Yazdığın alerjen bilgilerini yeniden kontrol et.'
        : 'Olası alerjenleri tarif, etiket ve çapraz temas bilgileriyle doğrula.';
    }
    suggestFields();
    if (data.startsAt) fields.start.value = clock(data.startsAt);
    if (data.endsAt) fields.end.value = clock(data.endsAt);
    const qty = data.lines.map(line => {
      const li = node('li', ''), label = node('label', rowFor(line.key).name);
      label.className = 'student-field';
      const input = node('input', '');
      Object.assign(input, { type: 'number', min: '0', max: '30000', step: '1', required: true, value: String(line.units) });
      label.append(input);
      li.append(label);
      card.querySelector('[data-package-lines]').append(li);
      return { key: line.key, input };
    });
    fieldset.addEventListener('input', event => {
      group.check.checked = false;
      group.note.textContent = '';
      if (event.target === fields.price) {
        customPrice = true;
        priceSource.textContent = '';
      }
      if (event.target === fields.allergens) customAllergens = true;
      const before = ingredients(group).join(', ').slice(0, 500);
      group.count = fields.count.valueAsNumber || 0;
      group.lines = qty.map(({key, input}) => ({key, units: input.valueAsNumber || 0})).filter(line => line.units > 0);
      if (qty.some(x => x.input === event.target)) {
        if (fields.description.value === before) fields.description.value = ingredients(group).join(', ').slice(0, 500);
        suggestFields();
      }
      header(group);
      renderSummary();
    });
    card.querySelector('[data-package-delete]').onclick = () => {
      state.groups = state.groups.filter(g => g !== group);
      card.remove();
      renderSummary();
      view.querySelector('#business-batch-results-title').focus();
    };
    card.querySelector('input[type=file]').onchange = e => void imageChange(group, e.target);
    card.querySelector('[data-image-remove]').onclick = () => {
      group.photo = null;
      const image = card.querySelector('img');
      image.removeAttribute('src');
      image.hidden = card.querySelector('[data-image-remove]').hidden = true;
      group.note.textContent = 'Görsel kaldırıldı.';
    };
    group.check.onchange = renderControls;
    card.querySelector('[data-package-approve]').onclick = () => void approve([group], group.note);
    header(group);
    cards.append(card);
    return group;
  }

  function validate(group) {
    const { fields, card } = group;
    for (const field of card.querySelectorAll('fieldset input, fieldset textarea')) {
      if (!field.checkValidity() || !field.value.trim()) {
        card.open = true;
        field.focus();
        field.reportValidity();
        return 'Paket bilgilerini ve teslim saatlerini tamamla.';
      }
    }
    if (!group.lines.length) return 'En az bir ürün seç.';
    const start = timestamp(fields.start.value), end = timestamp(fields.end.value);
    if (!(end > Math.max(start, Date.now())) || end - start > 86400000) {
      return 'Teslim bitişi gelecekte ve başlangıçtan sonra olmalı. Aralık en fazla 24 saat olabilir.';
    }
    if ([fields.name, fields.description, fields.allergens].some(field => forbiddenAllergenClaim.test(field.value))) return 'Olası alerjenleri ve çapraz temas bilgisini belirt.';
  }

  async function approve(groups, feedback) {
    const selection = groups.filter(ready);
    if (!selection.length || state.busy || !form.reportValidity() || state.text !== form.elements.inventory.value.trim()) return;
    for (const group of selection) {
      const message = validate(group);
      if (message) { group.card.open = true; feedback.textContent = group.note.textContent = message; return; }
    }
    if (state.groups.some(g => !g.lines.length || !Number.isInteger(g.count) || g.count < 1)) {
      feedback.textContent = 'Boş taslakları tamamla veya sil.';
      return;
    }
    setBusy(true);
    feedback.textContent = 'Paket bilgileri kontrol ediliyor…';
    try {
      const response = await distribute(state.text, state.groups);
      if (!state.active) return;
      if (response.status !== 'distribution') {
        feedback.textContent = 'Paketlerdeki toplam ürün adedini ve stokları kontrol et.';
        return;
      }
      const drafts = [];
      for (const group of selection) {
        const { fields } = group;
        const slot = response.groups[state.groups.indexOf(group)];
        const start = timestamp(fields.start.value), end = timestamp(fields.end.value);
        if (slot.endsAt && (end > Date.parse(slot.endsAt) || start < Math.floor(Date.parse(slot.startsAt) / 60000) * 60000)) {
          feedback.textContent = 'Teslim saatlerini ürünlerin ortak teslim aralığına göre düzenle.';
          return;
        }
        drafts.push({
          requestId: group.requestId, confirmed: true, name: fields.name.value.trim(), count: group.count,
          price: Math.round(fields.price.valueAsNumber * 100), ingredients: ingredients(group),
          allergens: fields.allergens.value.trim(), description: fields.description.value.trim(),
          start: new Date(start).toISOString(), end: new Date(end).toISOString(), photo: group.photo || null,
        });
      }
      const { data, error } = await client.rpc('publish_offers_v1', { drafts });
      if (data?.status === 'restricted') {
        feedback.textContent = 'Fırsatlar’a eklemek için onaylı ve kataloğa bağlı bir işletme hesabı gerekiyor.';
        return;
      }
      if (error || data?.status !== 'published' || data.ids?.length !== selection.length) throw Error();
      for (const group of selection) {
        group.approved = true;
        header(group);
        group.note.textContent = 'Paket Fırsatlar’a eklendi.';
      }
      if (feedback === globalFeedback) feedback.textContent = selection.length + ' paket türü Fırsatlar’a eklendi.';
      link.hidden = false;
      globalThis.notifyPackageChange?.();
    } catch {
      feedback.textContent = 'Paketin Fırsatlar’a eklendiği doğrulanamadı. Tekrar dene.';
    } finally {
      if (state.active) setBusy(false);
    }
  }

  form.addEventListener('input', () => {
    globalFeedback.textContent = '';
    renderControls();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.busy || !form.reportValidity()) return;
    const text = form.elements.inventory.value.trim();
    setBusy(true);
    status.textContent = 'Ürün dağılımı hesaplanıyor…';
    try {
      const response = await distribute(text);
      if (!state.active) return;
      if (response.status === 'clarify') {
        status.textContent = 'En fazla 30 ürünü virgülle veya ayrı satırlarda yaz.';
        return;
      }
      if (response.status !== 'distribution') throw Error('distribution');
      link.hidden = true;
      state.text = text;
      state.rows = response.rows;
      state.medianKurus = response.medianKurus;
      cards.replaceChildren();
      state.groups = response.groups.map(addCard);
      state.groups[0]?.card.setAttribute('open', '');
      globalFeedback.textContent = '';
      results.hidden = false;
      renderSummary();
      status.textContent = state.groups.length
        ? 'Paket taslakları hazır.'
        : 'Paket oluşturulamadı. Kalan ürünlerin nedenlerini incele.';
      view.querySelector('#business-batch-results-title').focus();
    } catch {
      status.textContent = 'Dağılım alınamadı. Ürünleri kontrol edip yeniden dene.';
    } finally {
      if (state.active) setBusy(false);
    }
  });
  approveAll.addEventListener('click', () => void approve(state.groups, globalFeedback));
  return {
    clear() {
      state.active = false;
      form.reset();
      cards.replaceChildren();
      results.hidden = true;
    },
  };
}
