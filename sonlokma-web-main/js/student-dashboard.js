import { getMembershipClient } from './supabase-client.js';
import { myOrders, pickupLabels, isOpenOrder, watchPickups } from './orders.js';
import { initStudentSearch } from './student-search.js';
import { showDailyRights } from './package-rights.js';
import { studentBadgeLevels, studentBadgeProgress, orderedPackageCount, summarizeDeliveredOrders } from './student-badges.js';

const groups = [
  ['Hesabım', [['genel-bakis', 'Genel Bakış', 'grid'], ['siparisler', 'Geçmiş Siparişlerim', 'package']]],
  ['SonLokma Deneyimi', [['asistan', 'Yapay Zekâ Paket Asistanı', 'spark'], ['rozetler', 'Rozetlerim', 'badge'], ['kuponlar', 'Kuponlarım', 'coupon']]],
  ['Hesap', [['bildirimler', 'Bildirimler', 'bell'], ['ayarlar', 'Hesap Ayarlarım', 'settings']]],
];
const iconPaths = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  package: 'm3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4m-9 4v10M7.5 5l9 4',
  heart: 'M12 21 4 13C-2 7 6 1 12 7c6-6 14 0 8 6z',
  spark: 'm12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
  badge: 'M12 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14z M7 15l-1 6 6-2 6 2-1-6',
  coupon: 'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6z M14 7v2m0 2v2m0 2v2',
  gift: 'M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C3 8 6 0 10 4l2 4c9 0 6-8 2-4z',
  bell: 'M5 16h14l-2-4v-2a5 5 0 0 0-10 0v2z M10 20h4',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
  settings: 'M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-6 0v6',
  shield: 'M12 2l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6z M8 12l3 3 5-5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M12 6v6l4 2',
  reject: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M8.5 8.5l7 7m0-7-7 7',
  document: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 13h6m-6 4h6',
  coin: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M10 6v12c4 0 6-2 6-5M7 10l7-2m-7 6 7-2',
  lock: 'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3',
};
const verification = {
  not_submitted: ['Yüklenmedi', 'Belge yüklemek isteğe bağlıdır.'],
  pending: ['Belge alındı', 'Belgen alındı.'],
  approved: ['Belge onaylandı', 'Öğrenci doğrulaman tamamlandı.'],
  rejected: ['Başvuru Reddedildi', 'Başvurunun durumunu bildirimlerinden takip edebilirsin.'],
  resubmit_required: ['Yeni Belge Gerekli', 'Başvurunu güncellemek için belge alanına dön.'],
};
const date = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });
const dateTime = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' });
const money = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const get = (selector) => document.querySelector(selector);
const create = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
const shell = get('#student-shell');
const sidebar = get('#student-sidebar');
const menu = get('#student-menu');
const nav = get('#student-nav');
const main = get('#student-main');
const gate = get('#student-gate');
const dialog = get('#student-password');
let client;
let member;
let notices = [];
let noticeError = false;
// These collections are populated only once their owner-scoped services exist.
const collections = { orders: [], coupons: [] };

function drawIcon(target, name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) {
    svg.setAttribute(key, value);
  }
  path.setAttribute('d', iconPaths[name]);
  svg.append(path);
  target.replaceChildren(svg);
}

function icon(name) {
  const node = create('span');
  node.className = 'student-icon';
  drawIcon(node, name);
  return node;
}

function setMenu(open) {
  sidebar.toggleAttribute('data-open', open);
  menu.setAttribute('aria-expanded', String(open));
}

function renderView(focus = false) {
  const views = [...main.querySelectorAll('[data-view]')];
  const route = location.hash.slice(1);
  const selected = views.find((view) => view.dataset.view === route);
  if (focus && location.hash && !selected) return;
  const active = selected ?? views[0];
  for (const view of views) view.hidden = view !== active;
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === '#' + active.dataset.view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  setMenu(false);
  if (focus && !shell.hidden) {
    active.querySelector('.student-view-title').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function syncHeaderAccount(signedIn) {
  for (const button of document.querySelectorAll('.site-header [data-account-open]')) {
    button.toggleAttribute('data-student-account-current', signedIn);
    if (signedIn) {
      button.setAttribute('aria-current', 'page');
      button.setAttribute('aria-label', 'Hesabım, oturum açık');
      button.removeAttribute('aria-haspopup');
      button.removeAttribute('aria-controls');
    } else {
      button.removeAttribute('aria-current');
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', 'hesap');
      if (button.classList.contains('mobile-account')) button.setAttribute('aria-label', 'Hesabım');
      else button.removeAttribute('aria-label');
    }
    if (button.classList.contains('header-account')) button.textContent = signedIn ? 'Hesabım' : 'Giriş Yap / Kaydol';
  }
}

function initNavigation() {
  for (const [title, items] of groups) {
    const group = create('section');
    group.className = 'student-nav-group';
    group.append(create('h2', title));
    for (const [id, label, symbol] of items) {
      const link = create('a');
      link.href = '#' + id;
      link.append(icon(symbol), label);
      link.addEventListener('click', () => {
        if (location.hash === link.hash) renderView(true);
      });
      group.append(link);
    }
    nav.append(group);
  }
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  sidebar.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebar.hasAttribute('data-open')) {
      setMenu(false);
      menu.focus();
    }
  });
  window.addEventListener('hashchange', () => renderView(true));
}

function renderProfile(profile, student, user, application) {
  const name = profile.display_name?.trim() || 'Öğrenci';
  const firstName = name.split(/\s+/)[0];
  const state = student.verification_status;
  const [status] = verification[state] ?? ['Durum bilinmiyor'];
  const reason = ['rejected', 'resubmit_required'].includes(state) && application?.student_status === state
    ? application.decision_reason?.trim() : '';
  const values = {
    name, initial: Array.from(firstName)[0].toLocaleUpperCase('tr-TR'),
    greeting: `Merhaba, ${firstName}!`,
    institution: student.institution_name === 'Sunum kaydı' ? '' : student.institution_name || 'Üniversite bilgisi yok',
    email: user.email, verification: status, reason,
    applied: application?.created_at ? date.format(new Date(application.created_at)) : '—',
  };
  for (const node of document.querySelectorAll('[data-student]')) node.textContent = values[node.dataset.student] ?? '';
  for (const field of document.querySelectorAll('[data-student="institution"]')) {
    field.hidden = !values.institution;
    if (field.matches('dd')) field.previousElementSibling.hidden = field.hidden;
  }
  for (const card of document.querySelectorAll('.student-verification')) {
    card.dataset.tone = 'approved';
    drawIcon(card.querySelector('[data-verification-icon]'), 'shield');
  }
  document.querySelectorAll('[data-decision-reason]').forEach((node) => { node.hidden = !reason; });
  get('[data-document]').hidden = !['not_submitted', 'rejected', 'resubmit_required'].includes(state);
}

function renderMedal(target, level, locked = false) {
  target.toggleAttribute('data-locked', locked);
  const image = create('img');
  image.width = 512;
  image.height = 512;
  image.decoding = 'async';
  image.alt = level.alt;
  image.src = level.image;
  target.replaceChildren(image);
  if (locked) {
    const lock = icon('lock');
    lock.classList.add('student-medal-lock');
    target.append(lock);
  }
}

function renderBadges() {
  const summary = summarizeDeliveredOrders(collections.orders);
  const earnedTier = Math.max(1, ...collections.coupons.map(coupon => coupon.tier || 1));
  const progress = studentBadgeProgress(orderedPackageCount(collections.orders), earnedTier);
  get('[data-stat="badges"]').textContent = collections.coupons.length;
  get('[data-stat="packages"]').textContent = summary.packages;
  get('[data-stat="coupons"]').textContent = collections.coupons.filter((coupon) => coupon.status === 'active').length;
  for (const card of document.querySelectorAll('[data-progress]')) {
    renderMedal(card.querySelector('[data-level-mark]'), progress.current);
    card.querySelector('[data-level-name]').textContent = progress.current.name;
    card.querySelector('[data-level-next]').textContent = progress.next
      ? `${progress.next.name} için ${progress.next.min - progress.count} paket kaldı.` : 'Tüm rozet seviyelerini tamamladın.';
    const meter = card.querySelector('progress');
    meter.setAttribute('aria-label', progress.next ? 'Bir sonraki rozete ilerleme' : 'Rozet ilerlemesi tamamlandı');
    meter.max = progress.max;
    meter.value = progress.next ? progress.value : meter.max;
    card.querySelector('[data-level-count]').textContent = progress.next
      ? `${progress.count} / ${progress.next.min} sipariş edilen paket` : `${progress.count} sipariş edilen paket`;
  }
  const cards = studentBadgeLevels.map((level) => {
    const locked = level.tier > progress.current.tier;
    const item = create('li');
    item.className = 'student-card';
    const mark = create('span');
    mark.className = 'student-medal';
    renderMedal(mark, level, locked);
    const heading = create('h3', level.name);
    const range = level.max === null ? `${level.min} ve üzeri` : `${level.min}–${level.max}`;
    const labels = create('div');
    labels.className = 'student-badge-labels';
    labels.append(create('span', locked ? 'Kilitli' : 'Kazanıldı'));
    if (level === progress.current) {
      const current = create('span', 'Mevcut Rozetin');
      current.className = 'student-badge-current';
      labels.append(current);
    }
    const reward = create('p');
    reward.className = 'student-badge-reward';
    reward.append(create('strong', locked ? 'Rozet ödülü' : 'Kazanılan ödül'),
      create('span', `%${level.discount} indirim kuponu · ${level.couponCode}`));
    item.append(mark, heading, create('p', `${range} sipariş edilen paket`), labels, create('p', level.description), reward);
    return item;
  });
  get('#student-badges').replaceChildren(...cards);
}

function fillFields(list, fields) {
  list.replaceChildren();
  for (const [label, value] of fields) {
    if (value != null && value !== '') list.append(create('dt', label), create('dd', String(value)));
  }
}

function recordCard(record, fields) {
  const card = get('#student-record-template').content.firstElementChild.cloneNode(true);
  card.querySelector('h2').textContent = record.name;
  if (typeof record.image === 'string' && /^assets\/image\/[\p{L}\d_/.\-]+\.(png|webp)$/u.test(record.image)
      && !record.image.split('/').includes('..')) {
    card.querySelector('img').src = record.image;
    card.querySelector('img').hidden = false;
  }
  fillFields(card.querySelector('dl'), fields);
  return card;
}

async function orderFeedback(dialog,order) {
  dialog.querySelector('[data-order-feedback]')?.remove();
  const root=create('div');
  root.dataset.orderFeedback='';
  root.className='student-actions';
  dialog.querySelector('dl').after(root);
  const call=(action,value=null)=>client.rpc('sonlokma_prototype_order_feedback',{
    p_order:order.id,p_action:action,p_value:value,
  });
  const state=await call('status').catch(()=>null);
  if(!dialog.open||!root.isConnected||state?.error||state?.data?.status!=='ready')return;
  const notice=create('p');
  notice.setAttribute('role','status');
  function action(label,choices,name,complete){
    const field=create('label',label), select=create('select');
    field.append(select);
    for(const [value,text] of choices){
      const option=create('option',text);
      option.value=value;
      select.append(option);
    }
    const button=create('button',name==='support'?'Destek talebi oluştur':'Değerlendirmeyi gönder');
    button.type='button';
    button.className='button button-secondary';
    button.disabled=complete;
    if(complete)button.textContent=name==='support'?'Destek talebi alındı':'Değerlendirme alındı';
    button.addEventListener('click',async()=>{
      button.disabled=true;
      const result=await call(name,select.value).catch(()=>null);
      if(!root.isConnected||!dialog.open)return;
      const saved=!result?.error&&['created','exists'].includes(result?.data?.status);
      notice.textContent=saved?(name==='support'?'Talebin prototip destek kuyruğuna eklendi.':'Anonim değerlendirme kaydedildi.'):
        'İşlem tamamlanamadı. Lütfen tekrar dene.';
      button.disabled=saved;
    });
    root.append(field,button);
  }
  action('Destek konusu',[['reservation_question','Rezervasyon sorusu'],['late_pickup','Teslim alma sorunu'],
    ['missing_item','Eksik ürün']],'support',state.data.supportSent);
  if(state.data.reviewEligible)action('Anonim işletme değerlendirmesi',[['positive','Olumlu'],['neutral','Nötr'],
    ['negative','Olumsuz']],'review',state.data.reviewSent);
  root.append(notice);
}

function orderCard(order) {
  const status = { ...pickupLabels, active: pickupLabels.awaiting_pickup, cancelled: 'İptal edildi', reserved: 'Rezervasyon' };
  const fields = [['Sipariş numarası', order.number], ['İşletme', order.business],
    ['Sipariş tarihi', order.date], ['Rezervasyon tutarı', order.paid], ['Durum', status[order.status]]];
  const pickupDate = typeof order.pickupAt === 'string' && Number.isFinite(Date.parse(order.pickupAt))
    ? dateTime.format(new Date(order.pickupAt)).replace(':', '.') : order.pickup;
  // pickupCode yalnızca yetkili öğrenciye ait sunucu kaydından gelir.
  const pickupCode = isOpenOrder(order.status) && /^\d{6}$/.test(order.pickupCode ?? '')
    ? order.pickupCode : null;
  const card = recordCard(order, []);
  card.classList.add('student-order');
  const copy = create('div');
  copy.className = 'student-order__copy';
  const state = create('strong', status[order.status] || 'Durum bilinmiyor');
  copy.append(state, card.querySelector('h2'), create('p', order.business),
    create('small', order.date + ' · ' + order.quantity + ' adet'));
  if (pickupCode) copy.append(create('strong', 'Teslim alma kodu · ' + pickupCode));
  card.querySelector('dl').replaceWith(copy);
  card.querySelector('.student-actions').append(create('strong', order.paid));
  const details = create('button', 'Sipariş Detayı');
  details.type = 'button';
  details.className = 'button';
  details.addEventListener('click', () => {
    const detail = get('#student-order-detail');
    detail.dataset.orderId = order.id;
    const list = detail.querySelector('dl');
    fillFields(list, [['Paket', order.name], ...fields, ['Teslim alma', pickupDate], ['Teslim alma kodu', pickupCode],
      ['Paket adedi', order.quantity], ['Toplam tutar', order.total]]);
    const lastField = list.lastElementChild;
    detail.showModal();
    void orderFeedback(detail,order);
    // Katalog kimliği yalnızca yetkilendirilmiş sipariş kaydından alınır.
    window.catalogAddressById(order.catalogBusinessId, true).then((address) => {
      if (address && detail.open && list.lastElementChild === lastField) {
        list.append(create('dt', 'İşletme adresi'), create('dd', address));
      }
    });
  });
  card.querySelector('.student-actions').append(details);
  return card;
}

function watchStudentOrders() {
  const notice = 'Siparişler şu anda yüklenemedi.';
  let version = 0, previous;
  async function refresh() {
    const current = ++version;
    let rows;
    try {
      const [orders, rewards] = await Promise.all([myOrders(client), client.rpc('my_rewards_v1')]);
      if (rewards.error || !Array.isArray(rewards.data)) throw Error('rewards');
      rows = orders;
      if (current !== version || shell.hidden) return;
      collections.coupons = rewards.data.map(r => {
        const level = studentBadgeLevels.find(b => b.tier === r.tier);
        return { tier: r.tier, name: level.name, code: r.code, discount: '%' + r.percent,
          reason: level.name + ' rozeti', status: r.usedAt ? 'used' : 'active',
          issued: dateTime.format(new Date(r.issuedAt)), used: r.usedAt && dateTime.format(new Date(r.usedAt)),
          terms: 'Normal siparişlerde bir kez kullanılabilir.' };
      });
    } catch {
      if (current !== version) return;
      get('#student-status').textContent = notice;
      return;
    }
    if (current !== version || shell.hidden) return;
    if (get('#student-status').textContent === notice) get('#student-status').textContent = '';
    const signature = JSON.stringify([rows, collections.coupons]);
    if (previous === signature) return rows.nextPickup;
    const [products] = await window.loadSonLokmaCatalog().catch(() => [[]]);
    if (current !== version || shell.hidden) return;
    const inbox = await client.from('notifications').select('id,event_type,title,read_at,created_at')
      .eq('recipient_id', member.id).order('created_at', { ascending: false }).limit(50);
    if (current !== version || shell.hidden) return;
    if (!inbox.error) { notices = inbox.data ?? []; noticeError = false; renderNotices(); }
    previous = signature;
    renderCoupons();
    collections.orders = rows.filter(row => row.studentView).map(row => ({
      ...row, name: (row.type === 'askida-paket' ? 'Askıda Paket · ' : '') + row.packageName,
      image: products.find(p => p.id === row.productId)?.gorsel,
      date: dateTime.format(new Date(row.orderedAt)), paidTotalKurus: row.totalKurus,
      paid: money.format(row.totalKurus / 100) + ' TL', total: money.format(row.totalKurus / 100) + ' TL',
    }));
    const dialog = get('#student-order-detail');
    if (dialog.open) {
      const currentOrder = collections.orders.find(row => row.id === dialog.dataset.orderId);
      if (!currentOrder) dialog.close();
      else {
        for (const term of dialog.querySelectorAll('dt')) {
          const value = term.nextElementSibling;
          if (term.textContent === 'Durum') value.textContent = pickupLabels[currentOrder.status] ?? 'İptal edildi';
          if (term.textContent === 'Teslim alma kodu' && !isOpenOrder(currentOrder.status)) {
            value.remove();
            term.remove();
          }
        }
      }
    }
    renderOrders();
    renderRecentOrders();
    renderBadges();
    return rows.nextPickup;
  }
  const refreshOrders = watchPickups(refresh, () => !shell.hidden);
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('sonlokma-packages');
    channel.onmessage = refreshOrders;
    window.addEventListener('pagehide', event => { if (!event.persisted) channel.close(); });
  }
}

function renderOrders() {
  const chosen = get('[name="orders"]:checked');
  const orders = collections.orders.filter((order) => chosen.value === 'all' || order.status === chosen.value
    || (chosen.value === 'active' && isOpenOrder(order.status)));
  get('[data-order-empty-message]').textContent = chosen.dataset.empty;
  get('[data-view="siparisler"] [data-filter-result]').hidden = Boolean(orders.length);
  get('#order-records').replaceChildren(...orders.map(orderCard));
}

function renderRecentOrders() {
  const recent = collections.orders.slice(0, 3);
  get('#recent-empty').hidden = Boolean(recent.length);
  get('#recent-records').replaceChildren(...recent.map(orderCard));
}

function renderCoupons() {
  const selected = get('[name="coupons"]:checked').value;
  const coupons = collections.coupons.filter((coupon) => coupon.status === selected);
  get('[data-view="kuponlar"] [data-filter-result]').hidden = Boolean(coupons.length);
  get('#coupon-records').replaceChildren(...coupons.map((coupon) => {
    const card = recordCard(coupon, [['İndirim', coupon.discount], ['Kod', coupon.code], ['Kazanılma nedeni', coupon.reason],
      ['Tanımlanma tarihi', coupon.issued], ['Kullanım tarihi', coupon.used], ['Koşullar', coupon.terms]]);
    if (coupon.status === 'active' && coupon.code && navigator.clipboard) {
      const copy = create('button', 'Kopyala');
      copy.type = 'button';
      copy.className = 'button';
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(coupon.code); copy.textContent = 'Kopyalandı'; }
        catch { copy.textContent = 'Kopyalanamadı'; }
      });
      card.querySelector('.student-actions').append(copy);
    }
    return card;
  }));
}

function noticeCategory(event) {
  if (event.startsWith('verification_')) return 'Öğrenci Doğrulama';
  if (event.startsWith('order_')) return 'Sipariş';
  if (event.startsWith('badge_')) return 'Rozet';
  if (event.startsWith('coupon_')) return 'Kupon';
  if (/^(student_registered$|account_|password_|business_)/.test(event)) return 'Hesap';
  return 'Sistem';
}

function renderNotices() {
  const category = get('#notice-filter').value;
  const list = get('#student-notices');
  list.replaceChildren();
  const items = notices.filter((entry) => !category || noticeCategory(entry.event_type) === category);
  get('#notice-status').textContent = noticeError ? 'Bildirimler şu anda alınamadı.'
    : items.length ? '' : 'Bu bölümde bildirim bulunmuyor.';
  for (const entry of items) {
    const item = get('#student-notice-template').content.firstElementChild.cloneNode(true);
    const kind = noticeCategory(entry.event_type);
    const symbol = { 'Öğrenci Doğrulama': 'shield', 'Sipariş': 'package', 'Rozet': 'badge', 'Kupon': 'coupon' }[kind] ?? 'bell';
    drawIcon(item.querySelector('[data-icon]'), symbol);
    item.querySelector('[data-notice-category]').textContent = kind;
    item.querySelector('[data-notice-title]').textContent = entry.title;
    const details = verification[entry.event_type.replace(/^verification_/, '')]?.[1];
    if (entry.event_type.startsWith('verification_') && details) item.querySelector('[data-notice-detail]').textContent = details;
    const time = item.querySelector('time');
    time.dateTime = entry.created_at;
    time.textContent = dateTime.format(new Date(entry.created_at)).replace(':', '.');
    const state = item.querySelector('[data-notice-state]');
    const read = item.querySelector('[data-notice-read]');
    state.textContent = entry.read_at ? 'Okundu' : 'Okunmadı';
    state.tabIndex = -1;
    read.hidden = Boolean(entry.read_at);
    read.addEventListener('click', async () => {
      read.disabled = true;
      try {
        const { data, error } = await client.rpc('mark_notification_read', { notification_uuid: entry.id });
        if (error || data !== true) throw new Error();
        entry.read_at = true;
        state.textContent = 'Okundu';
        read.hidden = true;
        state.focus();
      } catch {
        get('#notice-status').textContent = 'Bildirim güncellenemedi. Tekrar dene.';
        read.disabled = false;
      }
    });
    list.append(item);
  }
}

function initFilters() {
  for (const fieldset of document.querySelectorAll('[data-filter]')) {
    fieldset.addEventListener('change', (event) => {
      if (!event.target.dataset.empty) return;
      if (event.target.name === 'orders') {
        renderOrders();
      } else {
        fieldset.querySelector('[data-filter-result]').textContent = event.target.dataset.empty;
        renderCoupons();
      }
    });
  }
}

function showGate(message) {
  if (dialog.open) dialog.close();
  shell.hidden = true;
  for (const node of shell.querySelectorAll('[data-student]')) node.textContent = '';
  get('#student-notices').replaceChildren();
  notices = [];
  syncHeaderAccount(false);
  gate.hidden = false;
  get('#student-gate-status').textContent = message;
  get('#student-home').hidden = false;
}

async function loadDashboard() {
  try {
    const { supabaseConfig } = await import('./config.js');
    const local = location.hostname === '127.0.0.1' && location.port === '5500';
    if (!local && supabaseConfig.membershipEnabled !== true) {
      showGate('Öğrenci hesabı bu adreste kullanılamıyor.');
      return;
    }
    client = await getMembershipClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user?.email_confirmed_at) {
      showGate('Öğrenci hesabını görmek için giriş yap.');
      return;
    }
    const user = data.user;
    const profile = await client.from('profiles').select('role,display_name').eq('id', user.id).maybeSingle();
    if (profile.error) throw profile.error;
    if (profile.data?.role !== 'student') {
      showGate('Bu alana yalnızca öğrenci hesapları erişebilir.');
      return;
    }
    const [student, application, inbox] = await Promise.all([
      client.from('student_profiles').select('institution_name,verification_status').eq('profile_id', user.id).single(),
      client.from('verification_requests').select('created_at,student_status,decision_reason').eq('student_id', user.id)
        .order('created_at', { ascending: false }).limit(1).maybeSingle(),
      client.from('notifications').select('id,event_type,title,read_at,created_at').eq('recipient_id', user.id)
        .order('created_at', { ascending: false }).limit(50),
    ]);
    if (student.error || !student.data) throw student.error ?? new Error();
    member = user;
    notices = inbox.error ? [] : inbox.data ?? [];
    noticeError = Boolean(inbox.error);
    renderProfile(profile.data, student.data, user, application.data);
    if (application.error) get('[data-student="applied"]').textContent = 'Başvuru bilgisi alınamadı';
    renderBadges();
    renderOrders();
    renderRecentOrders();
    renderCoupons();
    renderNotices();
    gate.hidden = true;
    initStudentSearch(client);
    showDailyRights(get('#student-rights'));
    shell.hidden = false;
    watchStudentOrders();
    syncHeaderAccount(true);
    renderView();
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (session && session.user.id !== member.id)) {
        showGate('Oturumun kapandı. Hesabına erişmek için yeniden giriş yap.');
      }
    });
  } catch {
    showGate('Öğrenci hesabı şu anda açılamıyor. Daha sonra yeniden dene.');
  }
}

initNavigation();
initFilters();
for (const node of shell.querySelectorAll('[data-icon]')) drawIcon(node, node.dataset.icon);
get('#notice-filter').addEventListener('change', renderNotices);
for (const button of shell.querySelectorAll('[data-logout]')) {
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      location.replace('index.html');
    } catch {
      button.disabled = false;
      get('#student-status').textContent = 'Oturum kapatılamadı. Yeniden dene.';
    }
  });
}

const change = get('#student-change-password');
const passwordForm = get('#student-password-form');
const passwordStatus = get('#student-password-status');
change.addEventListener('click', () => dialog.showModal());
get('#student-password-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  passwordForm.reset();
  passwordStatus.textContent = '';
  if (!shell.hidden) change.focus();
});
passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const [current, password, confirmation] = ['current', 'password', 'confirmation']
    .map((name) => passwordForm.elements.namedItem(name).value);
  if (password.length < 8 || ![/\p{Lu}/u, /\p{Ll}/u, /[0-9]/, /[\p{P}\p{S}]/u].every((rule) => rule.test(password))) {
    passwordStatus.textContent = 'Yeni şifre belirtilen koşulları karşılamalı.';
    return;
  }
  if (password !== confirmation) {
    passwordStatus.textContent = 'İki şifre aynı olmalı.';
    return;
  }
  const submit = passwordForm.querySelector('[type="submit"]');
  submit.disabled = true;
  passwordForm.reset();
  try {
    const { data, error } = await client.auth.getUser();
    if (error || data?.user?.id !== member.id) throw new Error();
    const result = await client.auth.updateUser({ current_password: current, password });
    if (result.error) throw result.error;
    if (dialog.open) dialog.close();
    get('#student-status').textContent = 'Şifren güncellendi.';
  } catch {
    passwordStatus.textContent = 'Şifre güncellenemedi. Mevcut şifreni ve yeni şifre koşullarını kontrol et.';
  } finally {
    submit.disabled = false;
  }
});
void loadDashboard();
window.addEventListener('pagehide', () => { shell.hidden = true; });
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
