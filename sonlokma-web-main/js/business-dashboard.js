import { getMembershipClient } from './supabase-client.js';
import { initReviewAnalysis } from './business-reviews.js';
import { initBusinessActivity } from './business-activity.js';
import { initBusinessAccount } from './business-account.js';
import { trustBadges } from './business-badges.js';
import { watchAvailability } from './orders.js';
import { initBusinessPackageBatch } from './business-package-batch.js';
import { businessMembershipLabel } from './member-registration.js';

const navigation = [
  ['İşletmem', [
    ['genel-bakis', 'Genel Bakış', 'grid'],
    ['paketlerim', 'Paketlerim', 'package'],
    ['siparisler', 'Siparişler', 'orders'],
  ]],
  ['Performans', [
    ['performans-analizi', 'Performans Analizi', 'sales'],
    ['guven-rozetleri', 'Güven Rozetleri', 'shield'],
  ]],
  ['Yapay Zekâ', [
    ['ai-paket-olustur', 'Yapay Zekâyla Paket Oluştur', 'spark'],
    ['yorum-analizi', 'Yapay Zekâ Destekli Yorum Analizi', 'review'],
  ]],
  ['Hesap', [
    ['bildirimler', 'Bildirimler', 'bell'],
    ['isletme-ayarlari', 'İşletme Ayarları', 'settings'],
  ]],
];


const paths = {
  store: 'M3 9l2-5h14l2 5v3a3 3 0 0 1-4.5 2.6A3 3 0 0 1 12 14a3 3 0 0 1-4.5.6A3 3 0 0 1 3 12z M5 15v6h14v-6 M10 21v-4h4v4 M3 9h18',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  spark: 'm12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z',
  review: 'M4 5h16v12H9l-5 4z M8 9h8m-8 4h6',
  package: 'm3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4m-9 4v10M7.5 5l9 4',
  orders: 'M6 5h12v16H6z M9 5V3h6v2 M9 10h6m-6 4h6m-6 4h4',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  check: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M8 12l3 3 5-6',
  cancel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9 9l6 6m0-6-6 6',
  sales: 'M4 3v17h17 M8 16v-3 M13 16V9 M18 16V5',
  shield: 'M12 2l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6z M8 12l3 3 5-5',
  bell: 'M5 16h14l-2-4v-2a5 5 0 0 0-10 0v2z M10 20h4',
  settings: 'M3 6h18M3 12h18M3 18h18M8 3v6m8 0v6m-6 0v6',
  lock: 'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3',
  leaf: 'M4 20C2 12 7 5 20 4c-1 13-8 18-16 16m0 0L15 9',
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function drawIcon(target, name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value);
  path.setAttribute('d', paths[name]);
  svg.append(path);
  target.append(svg);
}

function icon(name) {
  const node = element('span', '', 'student-icon');
  drawIcon(node, name);
  return node;
}

function renderTrustBadges(shell, earned) {
  for (const list of shell.querySelectorAll('[data-business-badges]')) {
    list.replaceChildren();
    const collection = list.classList.contains('business-trust-collection');
    for (const badge of trustBadges) {
      const item = element('li', '', collection ? 'student-card business-trust-card' : 'business-trust-row');
      const isEarned = earned.has(badge.id);
      item.dataset.badgeState = isEarned ? 'earned' : 'locked';
      if (collection) {
        item.id = 'rozet-' + badge.id;
        item.tabIndex = -1;
        item.setAttribute('aria-labelledby', item.id + '-title');
      }
      const art = element('span', '', 'student-medal');
      art.setAttribute('aria-hidden', 'true');
      const image = element('img');
      image.src = 'assets/image/rozet/' + badge.image;
      image.alt = '';
      image.width = 1254;
      image.height = 1254;
      image.decoding = 'async';
      art.append(image);
      if (!isEarned) {
        art.setAttribute('data-locked', '');
        const lock = icon('lock');
        lock.classList.add('student-medal-lock');
        art.append(lock);
      }

      const content = element('div', '', 'business-trust-content');
      const title = element('h3', badge.name);
      if (collection) {
        title.id = item.id + '-title';
      } else {
        const link = element('a', badge.name);
        link.href = '#rozet-' + badge.id;
        title.replaceChildren(link);
      }
      const state = element('span', isEarned ? 'Kazanılmış' : 'Kilitli', 'business-trust-state');
      const criterion = element('p', '', 'business-trust-criterion');
      criterion.append(element('strong', 'Kriter özeti'), ' ' + badge.criterion);
      content.append(title, state, element('p', badge.description), criterion);
      item.append(art, content);
      list.append(item);
    }
  }
}

export async function initBusinessDashboard() {
  const get = (id) => document.getElementById(id);
  const shell = get('business-shell');
  const sidebar = get('business-sidebar');
  const main = get('business-main');
  const gate = get('business-gate');
  const menu = get('business-menu');
  const nav = get('business-nav');
  const fields = [...shell.querySelectorAll('[data-business]')];
  const accountButtons = [...document.querySelectorAll('.site-header [data-account-open]')];
  let accountSections;
  let packageAssistant, reviews;

  function setMenu(open) {
    sidebar.toggleAttribute('data-open', open);
    menu.setAttribute('aria-expanded', String(open));
  }

  function renderView(focus = false) {
    const views = [...main.querySelectorAll('[data-business-view]')];
    const badge = get(location.hash.slice(1));
    const target = badge?.matches('.business-trust-card') ? badge : null;
    const selected = target?.closest('[data-business-view]')
      ?? views.find((view) => '#' + view.dataset.businessView === location.hash);
    if (focus && location.hash && !selected) return;
    const active = selected ?? views[0];
    if (active.dataset.businessView !== 'siparisler') get('business-order-dialog').close();
    for (const view of views) view.hidden = view !== active;
    accountSections?.show(active.dataset.businessView);
    reviews?.show(active.dataset.businessView);
    for (const link of nav.querySelectorAll('a')) {
      if (link.hash === '#' + active.dataset.businessView) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    setMenu(false);
    if (focus && !shell.hidden) {
      (target ?? active.querySelector('.student-view-title')).focus({ preventScroll: true });
      if (target) target.scrollIntoView({ block: 'nearest' });
      else window.scrollTo(0, 0);
    }
  }

  function syncAccountButtons(signedIn) {
    for (const button of accountButtons) {
      button.toggleAttribute('data-business-account-current', signedIn);
      if (signedIn) {
        button.setAttribute('aria-current', 'page');
        button.removeAttribute('aria-haspopup');
        button.removeAttribute('aria-controls');
      } else {
        button.removeAttribute('aria-current');
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', 'hesap');
      }
      if (button.classList.contains('header-account')) button.textContent = signedIn ? 'Hesabım' : 'Giriş Yap / Kaydol';
      else button.setAttribute('aria-label', signedIn ? 'Hesabım, oturum açık' : 'Hesabım');
    }
  }

  function showGate(message) {
    shell.hidden = true;
    get('business-order-dialog').close();
    accountSections?.clear();
    packageAssistant?.clear();
    reviews?.clear();
    for (const field of fields) field.textContent = '';
    syncAccountButtons(false);
    gate.hidden = false;
    get('business-gate-status').textContent = message;
    get('business-home').hidden = false;
  }

  for (const [title, items] of navigation) {
    const group = element('section', '', 'student-nav-group');
    group.append(element('h2', title));
    for (const [id, label, symbol] of items) {
      const link = element('a');
      link.href = '#' + id;
      link.append(icon(symbol), label);
      link.addEventListener('click', () => {
        if (location.hash === link.hash) renderView(true);
      });
      group.append(link);
    }
    nav.append(group);
  }

  renderTrustBadges(shell, new Set());
  for (const target of shell.querySelectorAll('[data-business-icon]')) drawIcon(target, target.dataset.businessIcon);
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  shell.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !sidebar.hasAttribute('data-open')) return;
    setMenu(false);
    menu.focus();
  });
  window.addEventListener('hashchange', () => renderView(true));

  const { supabaseConfig } = await import('./config.js');
  const local = location.hostname === '127.0.0.1' && location.port === '5500';
  if (!local && supabaseConfig.membershipEnabled !== true) {
    showGate('İşletme hesabı bu adreste kullanılamıyor.');
    return;
  }

  const client = await getMembershipClient();
  const { data, error } = await client.auth.getUser();
  const user = data?.user;
  if (error || !user?.email_confirmed_at) {
    showGate('İşletme hesabını görmek için doğrulanmış hesabınla giriş yap.');
    return;
  }
  let sessionEnded = false;
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (session && session.user.id !== user.id)) {
      sessionEnded = true;
      showGate('Oturumun kapandı. Hesabına erişmek için yeniden giriş yap.');
    }
  });
  const profile = await client.from('profiles').select('role,display_name').eq('id', user.id).maybeSingle();
  if (sessionEnded) return;
  if (profile.error) throw profile.error;
  if (profile.data?.role !== 'business') {
    showGate('Bu alana yalnızca işletme hesapları erişebilir.');
    return;
  }
  const result = await client.from('business_profiles').select('id,name,verification_status,category:categories(name,slug)')
    .eq('owner_id', user.id).eq('is_demo', false).maybeSingle();
  if (sessionEnded) return;
  if (result.error) throw result.error;
  if (!result.data) {
    showGate('Bu hesaba bağlı bir işletme profili bulunamadı.');
    return;
  }

  const name = result.data.name;
  const values = {
    name,
    greeting: `Merhaba, ${name}!`,
    category: result.data.category?.name ?? 'Kategori bilgisi yok',
    membership: businessMembershipLabel(result.data.verification_status) ?? 'Durum bilgisi yok',
  };
  for (const field of fields) field.textContent = values[field.dataset.business];
  reviews = initReviewAnalysis(shell, client, supabaseConfig.presentation || supabaseConfig.projectRef === 'local');
  if (supabaseConfig.presentation) {
    shell.querySelector('[name="business-period"][value="year"]').checked = true;
    initBusinessActivity(shell, result.data.id, {
      businessId: result.data.id, asOf: new Date('2026-10-31T12:00:00+03:00'),
    }, client);
  } else {
    initBusinessActivity(shell, result.data.id, null, client);
  }
  accountSections = initBusinessAccount(shell, client, user, result.data.id, (node) => drawIcon(node, 'bell'));
  packageAssistant = initBusinessPackageBatch(shell, client, result.data, user.id);
  gate.hidden = true;
  shell.hidden = false;
  syncAccountButtons(true);
  renderView();

  let lastTrust;
  watchAvailability(async () => {
    const { data, error } = await client.rpc('shop_trust_v1', { shop: result.data.id });
    return error ? null : data;
  }, trust => {
    const signature = JSON.stringify(trust);
    if (signature === lastTrust) return;
    lastTrust = signature;
    reviews.setCatalogId(trust?.catalogId);
    const earned = new Set(trust?.badges);
    renderTrustBadges(shell, earned);
    const note = shell.querySelector('[data-business-badge-note]');
    const sample = trust?.minimum ? 'Gerekli en az sipariş sayısı ' + trust.minimum + '.' : 'Rozet için gereken sipariş sayısı henüz belirlenmedi.';
    const rate = trust?.rate == null ? '' : ' Başarılı teslimat oranı %' + trust.rate.toLocaleString('tr-TR') + '.';
    const next = !earned.has('ogrenci-dostu') ? 'İş ortaklığının doğrulanması gerekiyor.'
      : !earned.has('guvenilir-esnaf') ? 'Güvenilir Esnaf için en az %94 başarılı teslimat gerekiyor.'
      : trust.meets97 ? 'Sıfır Atık Elçisi için Google puanı doğrulaması bekleniyor.'
      : 'Sıfır Atık Elçisi için en az %97 başarılı teslimat ve 4,7 doğrulanmış Google puanı gerekiyor.';
    note.textContent = trust ? trust.evaluated + ' sipariş değerlendirildi. ' + sample + rate + ' ' + next
      : 'Güven rozetleri kontrol edilemedi.';
  }, () => !sessionEnded && !shell.hidden);

  const packageList = shell.querySelector('[data-business-view="paketlerim"] .student-empty');
  watchAvailability(async () => {
    const { data, error } = await client.rpc('shop_packages_v1', { shop: result.data.id });
    if (error || !Array.isArray(data)) throw Error('packages');
    return data;
  }, rows => {
    shell.querySelector('[data-overview="active"]').textContent = rows?.filter(row => row.published && row.remaining > 0).length ?? '—';
    if (!rows?.length) {
      packageList.textContent = rows ? 'Henüz paket yok.' : 'Paketler yüklenemedi.';
      return;
    }
    packageList.replaceChildren(...rows.map(row => {
      const line = document.createElement('span');
      line.style.display = 'block';
      const state = !row.published ? 'Yayında değil' : row.remaining === null ? 'Satışa kapalı'
        : row.remaining === 0 ? 'Tükendi' : row.remaining + ' adet müsait';
      line.textContent = row.name + ' · ' + state;
      return line;
    }));
  }, () => !sessionEnded && !shell.hidden && ['', '#genel-bakis', '#paketlerim'].includes(location.hash));

  const logout = get('business-logout');
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
      if (signOutError) throw signOutError;
      location.replace('index.html');
    } catch {
      logout.disabled = false;
      const status = get('business-status');
      status.textContent = 'Oturum kapatılamadı. Yeniden dene.';
      status.hidden = false;
    }
  });
}
