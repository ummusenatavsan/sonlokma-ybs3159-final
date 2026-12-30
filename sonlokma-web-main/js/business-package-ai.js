const examples = {
  firin: [
    ['Fırın Ürünleri', '12 simit, 8 poğaça ve 4 kruvasan kaldı. Bunlardan karışık fırın paketleri oluşturmak istiyorum.'],
  ],
  tatli: [
    ['Tatlı Paketleri', '6 dilim cheesecake ve 8 brownie kaldı. Bunları karışık tatlı paketlerine ayırmak istiyorum.'],
  ],
  ogun: [
    ['Meze Paketleri', '6 porsiyon humus ve 4 porsiyon ezme kaldı. Bunlarla meze paketleri oluşturmak istiyorum.'],
    ['Ana Yemek Paketleri', '5 porsiyon tavuk ve 7 porsiyon pilav kaldı. Bunları akşam teslim alınabilecek öğün paketlerine ayırmak istiyorum.'],
    ['Sandviç ve Atıştırmalıklar', '4 sandviç ve 6 kurabiye kaldı. Bunlardan atıştırmalık paketleri oluşturmak istiyorum.'],
  ],
};

const formatPercent = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const isPositiveInteger = (value) => Number.isSafeInteger(value) && value > 0;
const isCatalogImage = (path) => typeof path === 'string' && /^assets\/image\/urunler\/[\p{L}\d_-]+\.webp$/u.test(path);

export function checkPackageStock(packageCount, quantities) {
  if (!isPositiveInteger(packageCount) || !quantities.length
      || quantities.some(({ amount, available }) => !isPositiveInteger(amount) || !Number.isSafeInteger(available) || available < 0)) {
    return 'unknown';
  }
  return quantities.some(({ amount, available }) => packageCount > Math.floor(available / amount)) ? 'exceeded' : 'within';
}

const pickupClock = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function createBusinessPackageService(client, business) {
  async function getDraft(fields) {
    const { data, error } = await client.functions.invoke('sonlokma-ai', {
      body: { task: 'package-generation', ...fields },
    });
    if (error || data?.version !== 1) throw new Error('package_service_unavailable');
    if (data.status === 'draft' && (data.businessId !== business.id || !Array.isArray(data.lines)
        || !data.lines.length || !Number.isFinite(Date.parse(data.startsAt))
        || Date.parse(data.endsAt) <= Date.parse(data.startsAt) || !Number.isFinite(Date.parse(data.endsAt))
        || !Number.isSafeInteger(data.unitPriceKurus))) throw new Error('invalid_draft');
    return data;
  }

  return {
    async suggest(text) {
      const data = await getDraft({ text });
      if (data.status === 'clarify') return { kind: 'clarification',
        question: 'Kaç paket hazırlamak istediğini ve her birine hangi üründen kaç adet koyacağını yaz.' };
      if (data.status === 'unavailable') return { kind: 'empty' };
      if (data.status !== 'draft') throw new Error('draft_unavailable');
      return {
        kind: 'suggestion', businessId: data.businessId, category: business.category?.slug,
        name: business.category?.name + ' Taslağı', packageCount: data.quantity,
        discountedPriceKurus: data.unitPriceKurus,
        pickupStart: pickupClock.format(new Date(data.startsAt)), pickupEnd: pickupClock.format(new Date(data.endsAt)),
        products: data.lines.map(line => ({ ...line, id: line.productId, businessId: data.businessId })),
        items: data.lines.map(line => ({ productId: line.productId, slotId: line.slotId, amount: line.units })),
      };
    },
    async validate(quantity, items, pickupStart, pickupEnd) {
      const draft = await getDraft({ quantity, items });
      if (draft.status !== 'draft') return false;
      const start = pickupClock.format(new Date(draft.startsAt));
      const end = pickupClock.format(new Date(draft.endsAt));
      if (start >= end) return pickupStart === start && pickupEnd === end;
      return pickupStart >= start && pickupEnd <= end && pickupStart < pickupEnd;
    },
  };
}

export function initBusinessPackageAi(shell, business, preview = null, service = null) {
  const view = shell.querySelector('[data-business-view="ai-paket-olustur"]');
  const get = (id) => view.querySelector('#business-ai-' + id);
  const prompt = get('prompt');
  const mode = get('mode');
  const composer = get('generate').closest('section');
  const generate = get('generate');
  const regenerate = get('regenerate');
  const status = get('status');
  const clarification = get('clarification');
  const answer = get('answer');
  const result = get('result');
  const fields = get('edit-fields');
  const field = (name) => fields.elements.namedItem(name);
  const items = get('items');
  const checks = [...view.querySelectorAll('.business-ai-checks input')];
  const edit = get('edit');
  const image = get('image');
  const imageField = field('image');
  const approve = get('approve');
  const approvalNote = get('publish-note');
  const source = preview ?? service;
  const slug = business.category?.slug;
  let active = true;
  let requestId = 0;
  let proposedPrices = [];
  let stockLines = [];
  let approved = false;
  let approving = false;
  const categoryName = business.category?.name ?? '';

  mode.textContent = preview
    ? 'Öneri ön izlemesi açık. Kayıt oluşturulmaz.'
    : 'Taslak, işletmenin kayıtlı ürünleri ve stokları üzerinden hazırlanır.';
  for (const [label, example] of Object.hasOwn(examples, slug) ? examples[slug] : []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = label;
    button.addEventListener('click', () => {
      prompt.value = example;
      prompt.dispatchEvent(new Event('input'));
      prompt.focus();
    });
    get('examples').append(button);
  }

  function setEditing(isEditing) {
    fields.disabled = !isEditing;
    edit.setAttribute('aria-expanded', String(isEditing));
    edit.textContent = isEditing ? 'Düzenlemeyi Bitir' : 'Öneriyi Düzenle';
    updateApproval();
  }

  function updateApproval() {
    approve.disabled = !service || Boolean(preview) || approving || approved || !fields.disabled ||
      !stockLines.length || !checks.every(check => check.checked);
  }

  function resetApproval() {
    approved = false;
    checks.forEach(check => { check.checked = false; });
    approvalNote.textContent = 'Onay bu oturumdaki taslağa uygulanır.';
    updateApproval();
  }

  function setImage() {
    const selected = imageField.selectedOptions[0];
    const path = selected?.value;
    image.hidden = !path;
    get('image-empty').hidden = Boolean(path);
    if (path) {
      image.src = path;
      image.alt = selected.textContent;
    } else {
      image.removeAttribute('src');
      image.alt = '';
    }
  }

  function updateValidation() {
    const stock = checkPackageStock(field('packageCount').valueAsNumber,
      stockLines.map(({ input, available }) => ({ amount: input.valueAsNumber, available })));
    get('stock').textContent = {
      exceeded: 'İstenen paket adedi mevcut miktarı aşıyor. Paket sayısını veya içeriği düzenle.',
      unknown: 'Paket sayısını ve ürün miktarlarını kontrol et. Stok henüz doğrulanmadı.',
      within: service ? 'Kayıtlı stok bu miktarı karşılıyor. Onay sırasında yeniden kontrol edilir.'
        : 'Stok doğrulaması bekleniyor.',
    }[stock];

    const normal = field('normalPrice').valueAsNumber;
    const discounted = field('discountedPrice').valueAsNumber;
    const changed = field('normalPrice').value !== proposedPrices[0] || field('discountedPrice').value !== proposedPrices[1];
    const invalid = field('normalPrice').value !== '' && field('discountedPrice').value !== ''
      && (normal < 0 || discounted < 0 || discounted >= normal);
    field('discount').value = changed ? 'Yeniden doğrulanmalı' : proposedPrices[2];
    get('price').textContent = invalid ? 'İndirimli fiyat normal satış fiyatından düşük olmalı.'
      : changed ? 'Fiyatlar değişti. İndirim oranı ve fiyatlar yeniden doğrulanmalı.'
        : 'Fiyatlar ve indirim oranı işletme ve sunucu doğrulaması bekliyor.';
  }

  function renderSuggestion(response) {
    if (response.businessId !== business.id || !business.id || response.category !== slug || !categoryName
        || !Array.isArray(response.products) || !Array.isArray(response.items) || !response.items.length) return false;
    const products = new Map(response.products.filter((product) => product?.businessId === business.id).map((product) => [product.id, product]));
    const used = new Set();
    for (const item of response.items) {
      if (!item || !products.has(item.productId) || used.has(item.productId) || !isPositiveInteger(item.amount)) return false;
      used.add(item.productId);
    }
    const values = {
      packageName: response.name,
      description: response.description,
      category: categoryName,
      packageCount: response.packageCount,
      normalPrice: Number.isSafeInteger(response.normalPriceKurus) ? (response.normalPriceKurus / 100).toFixed(2) : '',
      discountedPrice: Number.isSafeInteger(response.discountedPriceKurus) ? (response.discountedPriceKurus / 100).toFixed(2) : '',
      pickupStart: response.pickupStart,
      pickupEnd: response.pickupEnd,
      allergens: response.allergens,
    };
    for (const [key, value] of Object.entries(values)) field(key).value = value ?? '';
    proposedPrices = [field('normalPrice').value, field('discountedPrice').value,
      Number.isFinite(response.discountPercent) && response.discountPercent >= 0 && response.discountPercent <= 100
        ? '%' + formatPercent.format(response.discountPercent) : 'Doğrulanmadı'];
    stockLines = [];
    items.replaceChildren(...response.items.map((item) => {
      const product = products.get(item.productId);
      const line = document.createElement('li');
      const label = document.createElement('label');
      const input = document.createElement('input');
      label.className = 'student-field';
      label.textContent = product.name;
      input.type = 'number';
      input.min = '1';
      input.step = '1';
      input.inputMode = 'numeric';
      input.value = String(item.amount);
      label.append(input);
      line.append(label);
      stockLines.push({ input, available: product.available, slotId: item.slotId });
      return line;
    }));
    imageField.replaceChildren(new Option('Görsel seçilmedi', ''));
    for (const product of products.values()) {
      if (isCatalogImage(product.image)) imageField.add(new Option(product.imageLabel || product.name, product.image));
    }
    imageField.value = [...imageField.options].some((option) => option.value === response.image) ? response.image : '';
    resetApproval();
    setImage();
    updateValidation();
    setEditing(false);
    get('example-tag').hidden = !preview;
    result.hidden = false;
    return true;
  }

  async function suggest(focusResult = true) {
    const text = prompt.value.trim();
    status.textContent = '';
    clarification.hidden = true;
    result.hidden = true;
    if (!text || text.length > prompt.maxLength) {
      status.textContent = 'Kalan ürünleri ve miktarlarını en fazla 1000 karakterle yaz.';
      prompt.setAttribute('aria-invalid', 'true');
      prompt.focus();
      return;
    }
    prompt.removeAttribute('aria-invalid');
    if (!source) {
      status.textContent = 'Şu anda paket önerisi oluşturulamıyor. Lütfen daha sonra tekrar dene.';
      return;
    }

    const current = ++requestId;
    composer.setAttribute('aria-busy', 'true');
    generate.disabled = regenerate.disabled = true;
    status.textContent = 'Ön izleme hazırlanıyor…';
    try {
      const response = await source.suggest(text);
      if (!active || current !== requestId) return;
      if (response?.kind === 'clarification') {
        status.textContent = response.question || 'Ürünleri ve kalan miktarları netleştir.';
        answer.value = '';
        clarification.hidden = false;
        answer.focus();
      } else if (response?.kind === 'empty') {
        status.textContent = 'Kayıtlı ürün, miktar ve teslim aralığıyla uyumlu taslak bulunamadı.';
      } else if (response?.kind === 'suggestion' && renderSuggestion(response)) {
        status.textContent = preview ? 'Öneri ön izlemesi hazır.' : 'Paket taslağı hazır.';
        if (focusResult) get('result-title').focus();
      } else {
        throw new Error();
      }
    } catch {
      if (active && current === requestId) status.textContent = 'Paket önerisi alınamadı. Yeniden deneyebilirsin.';
    } finally {
      if (active && current === requestId) {
        composer.removeAttribute('aria-busy');
        generate.disabled = regenerate.disabled = false;
      }
    }
  }

  prompt.addEventListener('input', () => {
    ++requestId;
    composer.removeAttribute('aria-busy');
    generate.disabled = regenerate.disabled = false;
    prompt.removeAttribute('aria-invalid');
    status.textContent = '';
    clarification.hidden = true;
    result.hidden = true;
  });
  generate.addEventListener('click', () => suggest());
  regenerate.addEventListener('click', () => suggest());
  get('continue').addEventListener('click', () => {
    const detail = answer.value.trim();
    if (!detail || (!service && prompt.value.length + detail.length + 1 > prompt.maxLength)) {
      status.textContent = 'Eksik bilgiyi ekle ve toplam metni 1000 karakter içinde tut.';
      answer.focus();
      return;
    }
    prompt.value = service ? detail : prompt.value.trim() + '\n' + detail;
    void suggest();
  });
  edit.addEventListener('click', () => {
    if (approving) return;
    if (fields.disabled) {
      resetApproval();
      setEditing(true);
      field('packageName').focus();
    } else if (fields.reportValidity()) {
      setEditing(false);
    }
  });
  fields.addEventListener('input', () => {
    resetApproval();
    updateValidation();
  });
  for (const check of checks) check.addEventListener('change', () => {
    approved = false;
    approvalNote.textContent = 'Onay bu oturumdaki taslağa uygulanır.';
    updateApproval();
  });
  approve.addEventListener('click', async () => {
    if (approve.disabled) return;
    const quantity = field('packageCount').valueAsNumber;
    const lines = stockLines.map(({input, slotId}) => ({slotId, units:input.valueAsNumber}));
    const normal = field('normalPrice').valueAsNumber;
    const discounted = field('discountedPrice').valueAsNumber;
    if (!field('packageName').value.trim() || !field('allergens').value.trim()
        || !isPositiveInteger(quantity) || lines.some(line => !isPositiveInteger(line.units))
        || !Number.isFinite(normal) || !Number.isFinite(discounted) || discounted < 0 || discounted >= normal
        || !field('pickupStart').value || !field('pickupEnd').value) {
      approvalNote.textContent = 'Paket adını, alerjen bilgisini, miktarları, fiyatları ve teslim saatlerini kontrol et.';
      return;
    }
    const current = requestId;
    approving = true;
    checks.forEach(check => { check.disabled = true; });
    updateApproval();
    approvalNote.textContent = 'Stok ve teslim aralığı yeniden kontrol ediliyor…';
    try {
      const valid = await service.validate(quantity, lines, field('pickupStart').value, field('pickupEnd').value);
      if (active && current === requestId && checks.every(check => check.checked)) {
        approved = valid;
        approvalNote.textContent = valid ? 'Taslak işletme tarafından onaylandı.'
          : 'Stok veya teslim aralığı değişti. Paket bilgilerini kontrol et.';
      }
    } catch {
      if (active && current === requestId) approvalNote.textContent = 'Taslak doğrulanamadı. Yeniden deneyebilirsin.';
    } finally {
      approving = false;
      checks.forEach(check => { check.disabled = false; });
      if (active) updateApproval();
    }
  });
  imageField.addEventListener('change', setImage);
  if (preview?.initialPrompt) {
    prompt.value = preview.initialPrompt;
    void suggest(false);
  }
  return {
    clear() {
      active = false;
      ++requestId;
      prompt.value = answer.value = '';
      for (const input of fields.elements) input.value = '';
      items.replaceChildren();
      image.removeAttribute('src');
      result.hidden = clarification.hidden = true;
    },
  };
}
