import { myOrders, pickupLabels, isOpenOrder, watchPickups } from './orders.js';
const timezone = 'Europe/Istanbul';
const calendarDay = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: 'numeric', day: 'numeric' });
const dateRange = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', dateStyle: 'long' });
const dateTime = new Intl.DateTimeFormat('tr-TR', { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' });
const time = new Intl.DateTimeFormat('tr-TR', { timeZone: timezone, hour: '2-digit', minute: '2-digit' });
const money = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = new Intl.NumberFormat('tr-TR');
const percent = new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 1 });

const statuses = new Map([
  ['no_show', 'Teslim alınmadı'],
  ['new', 'Yeni'],
  ...Object.entries(pickupLabels),
  ['cancelled', 'İptal Edildi'],
]);

export function performancePeriod(key, now = new Date()) {
  const { year, month, day } = Object.fromEntries(calendarDay.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
  const today = new Date(Date.UTC(year, month - 1, day));
  if (key === 'year') {
    return { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year, 11, 31)) };
  }
  if (key === 'month') {
    return { start: new Date(Date.UTC(year, month - 1, 1)), end: new Date(Date.UTC(year, month, 0)) };
  }
  const monday = day - (today.getUTCDay() + 6) % 7;
  return { start: new Date(Date.UTC(year, month - 1, monday)), end: new Date(Date.UTC(year, month - 1, monday + 6)) };
}

// Rozet değerlendirmesi de aynı teslimat oranını kullanabilir. Eşikler frontend'de belirlenmez.
export function readDeliveryRates(verifiedRates) {
  if (verifiedRates?.coverage !== 'sufficient' || !Number.isSafeInteger(verifiedRates.finalizedOrders) || verifiedRates.finalizedOrders <= 0) {
    return { deliveryRate: null, cancellationRate: null };
  }
  const validRate = (value) => Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
  return { deliveryRate: validRate(verifiedRates.deliveryRate), cancellationRate: validRate(verifiedRates.cancellationRate) };
}

function formatTimestamp(value, formatter) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return null;
  return formatter.format(new Date(value)).replace(':', '.');
}

function orderFields(order) {
  const pickupStart = formatTimestamp(order.pickupStart, time);
  const pickupEnd = formatTimestamp(order.pickupEnd, time);
  return {
    number: order.number || 'Bilgi yok',
    packageName: (order.type === 'askida-paket' ? 'Askıda Paket · ' : '') + (order.packageName || 'Paket bilgisi yok'),
    quantity: Number.isSafeInteger(order.quantity) && order.quantity > 0 ? count.format(order.quantity) : 'Bilgi yok',
    date: formatTimestamp(order.orderedAt, dateTime) ?? 'Bilgi yok',
    total: Number.isSafeInteger(order.totalKurus) && order.totalKurus >= 0 ? money.format(order.totalKurus / 100) + ' TL' : 'Bilgi yok',
    pickup: formatTimestamp(order.pickupAt, dateTime) ?? (pickupStart && pickupEnd ? `${pickupStart} – ${pickupEnd}` : 'Bilgi yok'),
    status: statuses.get(order.status) ?? 'Durum bilgisi yok',
  };
}

function setupOrders(shell, orders, client, businessId, onOrders) {
  const filters = shell.querySelector('#business-order-filters');
  const empty = shell.querySelector('#business-orders-empty');
  const records = shell.querySelector('#business-order-records');
  const template = shell.querySelector('#business-order-template');
  const dialog = shell.querySelector('#business-order-dialog');
  const detailFields = shell.querySelector('#business-order-detail-fields');
  const search = filters.elements.namedItem('query');
  const status = filters.elements.namedItem('status');
  let dialogOpener;
  const code = dialog.querySelector('#business-pickup-code');
  const confirm = dialog.querySelector('.button--primary');
  const paymentOption = document.createElement('label');
  const payment = document.createElement('input');
  payment.type = 'checkbox';
  paymentOption.hidden = true;
  paymentOption.append(payment, ' İşletmede ödeme teyidini simüle et');
  code.after(paymentOption);
  const note = dialog.querySelector('#business-order-detail-note');
  const message = shell.querySelector('#business-delivery-note');
  let selected, previous;
  async function refresh() {
    if (!client || !['', '#genel-bakis', '#performans-analizi', '#siparisler'].includes(location.hash)) return;
    let nextPickup;
    try {
      const rows = await myOrders(client);
      nextPickup = rows.nextPickup;
      const owned = rows.filter(row => !row.studentView && row.businessId === businessId);
      const signature = JSON.stringify(owned);
      if (signature === previous) return nextPickup;
      previous = signature;
      orders = owned;
      if (dialog.open && selected) {
        const fresh = orders.find(row => row.id === selected.id);
        if (!fresh) dialog.close();
        else if (fresh.status !== selected.status) {
          selected = fresh;
          const label = orderFields(fresh).status;
          detailFields.querySelector('[data-current-status]').textContent = label;
          code.value = '';
          code.disabled = confirm.disabled = fresh.status !== 'ready';
          paymentOption.hidden = confirm.disabled || fresh.canSimulateStorePayment !== true;
          payment.checked = false;
          note.textContent = code.disabled ? label : 'Öğrencinin teslim alma kodunu gir.';
        }
      }
    } catch {
      previous = undefined;
      orders = null;
    }
    onOrders(orders);
    renderOrders();
    return nextPickup;
  }
  confirm.onclick = async () => {
    if (!selected || confirm.disabled) return;
    if (!/^\d{6}$/.test(code.value)) { note.textContent = 'Altı haneli kodu gir.'; code.focus(); return; }
    const order = selected;
    confirm.disabled = true;
    try {
      const simulatedPayment = !paymentOption.hidden && payment.checked;
      const { data, error } = await client.rpc(simulatedPayment ? 'sonlokma_sunum_confirm_pickup_v1' : 'deliver_order_v1',
        { selection:order.id, entered_code:code.value, ...(simulatedPayment && {simulate_store_payment:true}) });
      if (error) throw error;
      if (data.status === 'picked_up') {
        message.textContent = pickupLabels.picked_up;
        if (selected?.id === order.id) dialog.close();
        await reload();
      } else if (selected === order) {
        note.textContent = ({ early: 'Teslim alma saati henüz gelmedi.', cancelled: 'Sipariş iptal edildi.', wrong: 'Teslim alma kodu hatalı.', used: 'Bu kod daha önce kullanıldı.',
          limited: 'Deneme sınırına ulaştın. Beş dakika sonra tekrar dene.', expired:'Teslim süresi doldu.',
          payment_scope:'Bu siparişte ödeme simülasyonu kullanılamaz.' })[data.status] || 'Sipariş doğrulanamadı.';
        if (['used', 'cancelled', 'early'].includes(data.status)) { code.disabled = true; await reload(); }
      }
    } catch { if (selected === order) note.textContent = 'Teslimat doğrulanamadı. Tekrar dene.'; }
    finally { if (selected === order) { code.value = ''; confirm.disabled = code.disabled; } }
  };
  code.onkeydown = event => { if (event.key === 'Enter') confirm.click(); };

  function cardFor(order) {
    const card = template.content.firstElementChild.cloneNode(true);
    const fields = orderFields(order);
    card.dataset.orderStatus = order.status;
    for (const node of card.querySelectorAll('[data-order-field]')) node.textContent = fields[node.dataset.orderField];
    const button = card.querySelector('[data-order-detail]');
    const verify = card.querySelector('.button--primary');
    verify.disabled = !client || order.status !== 'ready';
    verify.onclick = () => { button.click(); dialogOpener = verify; code.focus(); };
    button.addEventListener('click', () => {
      selected = order;
      code.value = '';
      code.disabled = confirm.disabled = verify.disabled;
      payment.checked = false;
      paymentOption.hidden = verify.disabled || order.canSimulateStorePayment !== true;
      note.textContent = verify.disabled ? fields.status : 'Öğrencinin teslim alma kodunu gir.';
      dialogOpener = button;
      detailFields.replaceChildren(...[
        ['Sipariş numarası', fields.number], ['Paket', fields.packageName], ['Adet', fields.quantity],
        ['Sipariş tarihi', fields.date], ['Toplam tutar', fields.total], ['Teslim alma', fields.pickup],
        ['Sipariş durumu', fields.status],
      ].map(([label, value]) => {
        const group = document.createElement('div');
        const term = document.createElement('dt');
        const definition = document.createElement('dd');
        term.textContent = label;
        definition.textContent = value;
        if (label === 'Sipariş durumu') definition.dataset.currentStatus = '';
        group.append(term, definition);
        return group;
      }));
      const lastField = detailFields.lastElementChild;
      dialog.showModal();
      window.catalogAddressById(order.catalogBusinessId, true).then((address) => {
        if (!address || !dialog.open || detailFields.lastElementChild !== lastField) return;
        const group = document.createElement('div');
        const label = document.createElement('dt');
        const value = document.createElement('dd');
        label.textContent = 'İşletme adresi';
        value.textContent = address;
        group.append(label, value);
        detailFields.append(group);
      });
    });
    return card;
  }

  function renderOrders() {
    const query = search.value.trim().toLocaleLowerCase('tr-TR');
    const rows = (orders ?? []).filter((row) =>
      (!status.value || row.status === status.value)
      && (!query || [row.number, row.packageName].some((value) => typeof value === 'string' && value.toLocaleLowerCase('tr-TR').includes(query))));
    records.replaceChildren(...rows.map(cardFor));
    empty.hidden = rows.length > 0;
    empty.textContent = orders === null ? 'Siparişler yüklenemedi.'
      : orders.length === 0 ? 'Henüz sipariş yok.' : 'Arama ve filtrelere uyan sipariş bulunamadı.';
    for (const value of shell.querySelectorAll('[data-order-total]')) {
      value.textContent = orders === null ? '—' : count.format(orders.filter((row) => row.status === value.dataset.orderTotal).length);
    }
  }
  filters.addEventListener('submit', (event) => event.preventDefault());
  search.addEventListener('input', renderOrders);
  status.addEventListener('change', renderOrders);
  filters.addEventListener('reset', () => requestAnimationFrame(renderOrders));
  dialog.addEventListener('close', () => {
    code.value = '';
    selected = null;
    detailFields.replaceChildren();
    if (!shell.hidden) dialogOpener?.focus();
  });
  renderOrders();
  const reload = watchPickups(refresh, () => !shell.hidden);
}


function dayStamp(date) {
  const parts = Object.fromEntries(calendarDay.formatToParts(date).map(part => [part.type, Number(part.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}

const dayMs = 86400000;
const shortMonth = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'UTC' });

export function performanceSeries(orders, period, start, end) {
  const buckets = [];
  const top = new Map();
  const step = period === 'month' ? 7 : 1;
  for (let day = +start; day <= +end;) {
    const date = new Date(day);
    const next = period === 'year' ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth()+1, 1) : day + step * dayMs;
    const label = period === 'year' ? shortMonth.format(date) : period === 'week' ? weekday.format(date)
      : date.getUTCDate() + '–' + new Date(Math.min(next - dayMs, +end)).getUTCDate();
    buckets.push({ label, start: day, packages: 0, sales: 0 });
    day = next;
  }
  let delivered = 0, cancelled = 0, finalized = 0, packages = 0, sales = 0;
  for (const row of orders) {
    const time = Date.parse(row.orderedAt);
    if (!Number.isFinite(time)) continue;
    const day = dayStamp(time);
    if (day < +start || day > +end || !['picked_up','cancelled','no_show'].includes(row.status)) continue;
    finalized++;
    if (row.status === 'cancelled') cancelled++;
    if (row.status !== 'picked_up') continue;
    const bucket = buckets.findLast(item => item.start <= day);
    delivered++;
    packages += row.quantity;
    sales += row.totalKurus;
    bucket.packages += row.quantity;
    bucket.sales += row.totalKurus;
    const key = row.productId || row.packageName;
    const item = top.get(key) || { name: row.packageName, amount: 0 };
    item.amount += row.quantity;
    top.set(key, item);
  }
  return { buckets, top, delivered, cancelled, finalized, packages, sales };
}

function svgNode(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text != null) node.textContent = text;
  return node;
}

function plot(root, buckets, key) {
  const bars = key === 'packages';
  const values = buckets.map(b => bars ? b.packages : b.sales / 100);
  const max = Math.max(...values, 1);
  const step = 336 / values.length;
  const svg = svgNode('svg', { viewBox: '0 0 400 178', role: 'img',
    'aria-label': buckets.map((b,i) => b.label + ': ' + count.format(values[i]) + (bars ? ' paket' : ' TL')).join(', ') });
  for (const scale of [0, .5, 1]) {
    const y = 145 - 125 * scale;
    if (bars && !Number.isInteger(max * scale)) continue;
    svg.append(svgNode('line', {x1:56, x2:392, y1:y, y2:y, stroke:'currentColor', opacity:.2}),
      svgNode('text', {x:50, y:y+4, 'text-anchor':'end'}, count.format(max * scale)));
  }
  const points = values.map((v,i) => [56 + step * (i + .5), 145 - 125 * v / max]);
  if (!bars) svg.append(svgNode('polyline', { points: points.join(' '), fill:'none', stroke:'var(--color-primary)', 'stroke-width':3 }));
  points.forEach(([x,y],i) => {
    const shape = bars ? svgNode('rect', { x:x-step*.29, y, width:step*.58, height:145-y, rx:4, fill:'var(--color-highlight)' })
      : svgNode('circle', {cx:x, cy:y, r:4.5, fill:'var(--color-primary)'});
    shape.append(svgNode('title', {}, buckets[i].label + ' · ' + count.format(values[i]) + (bars ? ' paket' : ' TL')));
    svg.append(shape, svgNode('text', {x, y:166, 'text-anchor':'middle'}, buckets[i].label));
    if (bars && values[i]) svg.append(svgNode('text', {x, y:y-6, 'text-anchor':'middle'}, values[i]));
  });
  root.replaceChildren(svg);
}

function renderCharts(shell, data) {
  const grid = shell.querySelector('.business-chart-grid');
  grid.hidden = !data?.finalized;
  if (grid.hidden) return;
  for (const chart of grid.children) chart.hidden = !data.delivered && !chart.querySelector('.business-chart-ring');
  plot(grid.querySelector('.business-chart-columns'), data.buckets, 'packages');
  plot(grid.querySelector('.business-chart-line'), data.buckets, 'sales');
  const top = [...data.top.values()].sort((a,b) => b.amount - a.amount).slice(0,5);
  const bars = grid.querySelector('.business-chart-bars');
  bars.replaceChildren();
  for (const {name, amount} of top) {
    const label = document.createElement('span');
    label.textContent = name + ' · ' + count.format(amount) + ' adet';
    const bar = document.createElement('progress');
    bar.max = top[0].amount;
    bar.value = amount;
    bar.setAttribute('aria-label', name);
    bars.append(label, bar);
  }
  const ring = grid.querySelector('.business-chart-ring');
  const ratio = data.delivered / data.finalized;
  const value = document.createElement('strong');
  value.style.setProperty('--success', ratio * 100 + '%');
  value.textContent = percent.format(ratio);
  ring.replaceChildren(value, data.finalized + ' sonuçlanan siparişten ' + data.delivered + ' teslimat');
}

export function initBusinessActivity(shell, businessId, snapshot = null, client = null) {
  const owned = snapshot?.businessId === businessId ? snapshot : null;
  let orders = owned?.orders?.filter(row => row.businessId === businessId && !row.studentView) ?? null;
  const filters = shell.querySelector('.business-period-filter');
  const range = shell.querySelector('#business-period-range');
  function renderPerformance() {
    const period = filters.querySelector(':checked').value;
    const now = owned?.asOf ?? new Date();
    const {start, end} = performancePeriod(period, now);
    const until = new Date(Math.min(+end, dayStamp(now)));
    const data = orders && performanceSeries(orders, period, start, until);
    range.textContent = dateRange.formatRange(start, until) + (data && !data.finalized ? ' · Sonuçlanan sipariş yok.' : '');
    const values = {
      sales: data ? money.format(data.sales / 100) + ' TL' : '—',
      packages: data ? count.format(data.packages) : '—',
      deliveryRate: data?.finalized ? percent.format(data.delivered / data.finalized) : '—',
      cancellationRate: data?.finalized ? percent.format(data.cancelled / data.finalized) : '—',
    };
    for (const value of shell.querySelectorAll('[data-performance-value]')) value.textContent = values[value.dataset.performanceValue];
    renderCharts(shell, data);
  }
  function update(rows) {
    orders = rows;
    const done = rows?.filter(row => row.status === 'picked_up');
    const summary = {
      sales: done && money.format(done.reduce((sum,row) => sum + row.totalKurus, 0)/100) + ' TL',
      packages: done && count.format(done.reduce((sum,row) => sum + row.quantity, 0)),
      orders: rows?.filter(row => isOpenOrder(row.status)).length,
    };
    for (const [key,value] of Object.entries(summary)) shell.querySelector('[data-overview="' + key + '"]').textContent = value ?? '—';
    shell.querySelector('[data-recent-orders]').textContent = rows?.slice(0,3).map(row =>
      row.number + ' · ' + orderFields(row).status).join('\n') || 'Henüz sipariş yok.';
    renderPerformance();
  }
  filters.addEventListener('change', renderPerformance);
  update(orders);
  setupOrders(shell, orders, client, businessId, update);
}
