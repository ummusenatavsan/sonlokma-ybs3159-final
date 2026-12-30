import { initBusinessSettings } from './business-settings.js';

const pageSize = 30;
const noticeFields = 'id,event_type,title,created_at,read_at';
const noticeDate = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short',
});

function noticeCategory(event) {
  if (/^(order_|pickup_)/.test(event)) return 'Sipariş';
  if (/^(stock_|inventory_|low_stock_)/.test(event)) return 'Stok';
  if (/^badge_/.test(event)) return 'Rozet';
  if (/^(business_|account_|verification_)/.test(event)) return 'Hesap';
  return 'Sistem';
}

function initNotifications(shell, client, userId, drawBell) {
  const list = shell.querySelector('#business-notice-list');
  const filters = shell.querySelector('#business-notice-filter');
  const status = shell.querySelector('#business-notice-status');
  const empty = shell.querySelector('#business-notice-empty');
  const more = shell.querySelector('#business-notice-more');
  const retry = shell.querySelector('#business-notice-retry');
  const markAll = shell.querySelector('#business-notices-mark-all');
  const template = shell.querySelector('#business-notice-template');
  const ownNotices = (columns) => client.from('notifications').select(columns).eq('recipient_id', userId);
  let active = true;
  let loaded = false;
  let loading = false;
  let writing = false;
  let offset = 0;
  let generation = 0;

  function updateControls() {
    filters.disabled = writing;
    more.disabled = loading || writing;
    markAll.disabled = loading || writing || !loaded || !list.children.length;
    for (const button of list.querySelectorAll('[data-notice-read]')) button.disabled = writing;
  }

  function renderNotice(entry) {
    const node = template.content.firstElementChild.cloneNode(true);
    drawBell(node.querySelector('[data-business-icon]'));
    node.querySelector('[data-notice-category]').textContent = noticeCategory(entry.event_type);
    node.querySelector('[data-notice-title]').textContent = entry.title;
    const time = node.querySelector('time');
    const date = new Date(entry.created_at);
    if (Number.isFinite(date.getTime())) {
      time.dateTime = date.toISOString();
      time.textContent = noticeDate.format(date).replace(':', '.');
    }
    const state = node.querySelector('[data-notice-state]');
    state.textContent = entry.read_at ? 'Okundu' : 'Okunmamış';
    const button = node.querySelector('[data-notice-read]');
    button.hidden = Boolean(entry.read_at);
    button.addEventListener('click', () => markRead(entry.id));
    return node;
  }

  async function load(reset = true) {
    const request = ++generation;
    loading = true;
    retry.hidden = true;
    empty.hidden = true;
    if (reset) {
      offset = 0;
      list.replaceChildren();
    }
    more.hidden = true;
    updateControls();
    status.textContent = 'Bildirimler yükleniyor…';
    const unread = filters.querySelector(':checked').value === 'unread';
    try {
      let query = ownNotices(noticeFields);
      if (unread) query = query.is('read_at', null);
      const { data, error } = await query.order('created_at', { ascending: false })
        .order('id', { ascending: false }).range(offset, offset + pageSize - 1);
      if (!active || request !== generation) return;
      if (error) throw error;
      const rows = data ?? [];
      list.append(...rows.map(renderNotice));
      offset += rows.length;
      more.hidden = rows.length < pageSize;
      empty.textContent = unread ? 'Okunmamış bildirim yok.' : 'Henüz bildirim yok.';
      empty.hidden = Boolean(list.children.length);
      status.textContent = '';
      loaded = true;
    } catch {
      if (!active || request !== generation) return;
      status.textContent = 'Bildirimler alınamadı.';
      retry.hidden = false;
    } finally {
      if (active && request === generation) {
        loading = false;
        updateControls();
      }
    }
  }

  async function markRead(singleId) {
    if (writing || !active) return;
    writing = true;
    updateControls();
    status.textContent = 'Bildirim durumu güncelleniyor…';
    let updated = 0;
    let failed = false;
    const mark = async (id) => {
      const { data, error } = await client.rpc('mark_notification_read', { notification_uuid: id });
      if (error || data !== true) failed = true;
      else updated++;
    };
    try {
      if (singleId) {
        await mark(singleId);
      } else {
        let cursor;
        while (active) {
          let query = ownNotices('id').is('read_at', null);
          if (cursor) query = query.gt('id', cursor);
          const { data, error } = await query.order('id').limit(pageSize);
          if (error) throw error;
          for (const row of data ?? []) {
            if (!active) return;
            await mark(row.id);
          }
          if (!data || data.length < pageSize) break;
          cursor = data.at(-1).id;
        }
      }
    } catch {
      failed = true;
    } finally {
      if (active) {
        await load();
        if (active) {
          const loadError = !retry.hidden;
          status.textContent = failed ? (updated ? 'Bazı bildirimler güncellenemedi.' : 'Bildirim durumu güncellenemedi.')
            : loadError ? 'Bildirim durumu güncellendi. Liste yenilenemedi.'
              : updated ? 'Bildirimler okundu olarak işaretlendi.' : 'Okunmamış bildirim yok.';
          writing = false;
          updateControls();
          if (!shell.querySelector('[data-business-view="bildirimler"]').hidden) status.focus();
        }
      }
    }
  }
  markAll.addEventListener('click', () => markRead());
  filters.addEventListener('change', () => load());
  more.addEventListener('click', () => load(false));
  retry.addEventListener('click', () => load());

  return {
    setDefault(unread) {
      const next = filters.querySelector(unread ? '[value="unread"]' : '[value="all"]');
      if (next.checked) return;
      next.checked = true;
      loaded = false;
      generation++;
      loading = false;
      retry.hidden = true;
      list.replaceChildren();
    },
    open() { if (active && !loaded && !loading && retry.hidden) void load(); },
    clear() { active = false; generation++; list.replaceChildren(); status.textContent = ''; },
  };
}

export function initBusinessAccount(shell, client, user, business, drawBell) {
  const field = (key) => shell.querySelector('[data-business-profile="' + key + '"]');
  field('email').textContent = user.email || 'Bilgi mevcut değil.';
  const notices = initNotifications(shell, client, user.id, drawBell);
  const editor = initBusinessSettings(shell, client, business, notices);
  const dialog = shell.querySelector('#business-password-dialog');
  const form = shell.querySelector('#business-password-form');
  const status = shell.querySelector('#business-password-status');
  const result = shell.querySelector('#business-password-result');
  const trigger = shell.querySelector('#business-change-password');
  const settings = shell.querySelector('[data-business-view="isletme-ayarlari"]');
  const submit = form.querySelector('[type="submit"]');
  let active = true;

  const emailForm = shell.querySelector('#business-email-form');
  const emailStatus = shell.querySelector('#business-email-status');
  const emailButton = emailForm.querySelector('button');
  emailForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!active || emailButton.disabled) return;
    const input = emailForm.elements.namedItem('email');
    const email = input.value.trim().toLowerCase();
    emailButton.disabled = input.readOnly = true;
    emailStatus.textContent = 'Hesap kontrol ediliyor…';
    try {
      const current = await client.auth.getUser();
      if (!active) return;
      const account = current.data?.user;
      if (current.error || account?.id !== user.id || !account.email_confirmed_at) throw Error('session');
      if (account.email?.toLowerCase() === email) {
        emailStatus.textContent = 'Bu adres zaten hesabında kayıtlı.';
        return;
      }
      const { data, error } = await client.auth.updateUser({ email });
      if (!active) return;
      if (error || data?.user?.id !== user.id) throw Error('email');
      emailForm.reset();
      if (data.user.email?.toLowerCase() === email) {
        field('email').textContent = data.user.email;
        emailStatus.textContent = 'Hesap e-posta adresin güncellendi.';
      } else {
        emailStatus.textContent = 'Değişiklik isteğin alındı. Onay için mevcut ve yeni adresinin gelen kutularını kontrol et.';
      }
    } catch {
      if (active) emailStatus.textContent = 'E-posta değişikliği başlatılamadı. Adresi ve oturumunu kontrol et.';
    } finally {
      emailButton.disabled = input.readOnly = false;
    }
  });

  trigger.addEventListener('click', () => {
    result.textContent = '';
    dialog.showModal();
  });
  shell.querySelector('#business-password-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    form.reset();
    status.textContent = '';
    if (active && !shell.hidden && !settings.hidden) trigger.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!active || submit.disabled) return;
    const [current, password, confirmation] = ['current', 'password', 'confirmation'].map((name) => form.elements.namedItem(name).value);
    if (password.length < 8 || ![/\p{Lu}/u, /\p{Ll}/u, /[0-9]/, /[\p{P}\p{S}]/u].every((rule) => rule.test(password))) {
      status.textContent = 'Yeni şifre belirtilen koşulları karşılamalı.';
      return;
    }
    if (password !== confirmation) {
      status.textContent = 'Yeni şifreler eşleşmiyor.';
      return;
    }
    submit.disabled = true;
    form.reset();
    status.textContent = 'Şifre güncelleniyor…';
    try {
      const { data, error } = await client.auth.getUser();
      if (!active || !dialog.open) return;
      if (error || data?.user?.id !== user.id || !data.user.email_confirmed_at) throw new Error();
      const response = await client.auth.updateUser({ current_password: current, password });
      if (!active) return;
      if (response.error) throw response.error;
      dialog.close();
      result.textContent = 'Şifren güncellendi.';
    } catch {
      if (active && dialog.open) status.textContent = 'Şifre güncellenemedi. Mevcut şifreni kontrol edip yeniden dene.';
    } finally {
      submit.disabled = false;
    }
  });

  return {
    show(view) {
      if (view === 'isletme-ayarlari') editor.load();
      if (view === 'bildirimler') Promise.resolve(editor.load()).then(() => notices.open());
      if (view !== 'isletme-ayarlari') dialog.close();
    },
    clear() {
      active = false;
      notices.clear();
      dialog.close();
      form.reset();
      emailForm.reset();
      emailStatus.textContent = '';
      editor.clear();
      field('email').textContent = '';
    },
  };
}
