import { checkPackageImage } from './business-package-batch.js';

async function thumbnail(file) {
  if (!await checkPackageImage(file)) throw Error('image');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const scale = Math.min(160 / image.width, 160 / image.height);
    const width = image.width * scale, height = image.height * scale;
    canvas.getContext('2d').drawImage(image, (160-width)/2, (160-height)/2, width, height);
    const result = canvas.toDataURL('image/webp', 0.88);
    if (!result.startsWith('data:image/webp;base64,') || result.length > 90000) throw Error('image');
    return result;
  } finally { image.close(); }
}

export function initBusinessSettings(shell, client, business, notices) {
  const form = shell.querySelector('#business-profile-form');
  const fields = form.querySelector('fieldset');
  const note = form.querySelector('#business-profile-note');
  const retry = form.querySelector('[data-settings-retry]');
  const image = form.querySelector('img');
  const select = form.querySelector('[data-logo-select]');
  const remove = form.querySelector('[data-logo-delete]');
  const input = name => form.elements.namedItem(name);
  const names = ['contact','phone','address'];
  let active = true, saved, logo, pending;

  function preview(value) {
    logo = value || null;
    image.hidden = remove.hidden = !logo;
    image.previousElementSibling.hidden = Boolean(logo);
    if (logo) image.src = logo;
    else image.removeAttribute('src');
    select.textContent = logo ? 'Logoyu Değiştir' : 'Logo Ekle';
  }
  function restore() {
    for (const key of names) {
      input(key).value = saved?.[key] ?? '';
      input(key).setCustomValidity('');
    }
    input('image').value = '';
    input('unread').checked = saved?.unread ?? false;
    preview(saved?.logo);
    note.textContent = '';
  }
  async function request(changes = null) {
    fields.disabled = retry.hidden = true;
    note.textContent = changes ? 'Değişiklikler kaydediliyor…' : 'Ayarlar yükleniyor…';
    try {
      const { data, error } = await client.rpc('business_settings_v1', { business, changes });
      if (!active) return;
      if (error || !data) throw Error('settings');
      if (data.status === 'conflict') {
        note.textContent = 'Başka bir sekmede değişiklik yapıldı. Güncel bilgileri yüklemek için Yeniden Yükle’yi seç.';
        retry.hidden = false;
        return;
      }
      if (data.status === 'invalid') {
        note.textContent = 'Bilgiler kaydedilemedi. Telefon numarasını ve konumu kontrol et.';
        return;
      }
      if (data.status !== 'ok') throw Error('settings');
      const address = data.address || await globalThis.catalogAddressById(data.catalogId);
      if (!active) return;
      saved = { ...data, address: address || '' };
      restore();
      notices.setDefault(data.unread);
      note.textContent = !data.editable ? 'Profil düzenlemek için aktif işletme üyeliği gerekiyor.'
        : changes ? 'İşletme ayarların kaydedildi.' : '';
    } catch {
      if (!active) return;
      retry.hidden = !!changes;
      note.textContent = changes ? 'Ayarlar kaydedilemedi. Tekrar dene.' : 'İşletme ayarları yüklenemedi.';
    } finally {
      fields.disabled = !active || !saved?.editable || !retry.hidden;
    }
  }
  function load() {
    if (!pending && active && !saved) pending = request().finally(() => { pending = null; });
    return pending;
  }
  retry.onclick = () => { saved = null; load(); };
  select.onclick = () => input('image').click();
  remove.onclick = () => { preview(null); note.textContent = 'Logoyu kaldırmak için değişiklikleri kaydet.'; };
  input('image').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    fields.disabled = true;
    try {
      const value = await thumbnail(file);
      if (active) preview(value);
    } catch {
      if (active) note.textContent = 'En fazla 5 MB boyutunda geçerli bir JPG, PNG veya WebP dosyası seç.';
    } finally {
      event.target.value = '';
      if (active) fields.disabled = false;
    }
  };
  form.onreset = event => { event.preventDefault(); restore(); };
  form.oninput = () => {
    note.textContent = '';
    for (const key of names) input(key).setCustomValidity('');
  };
  function invalid(name, message) {
    const field = input(name);
    field.setCustomValidity(message);
    field.reportValidity();
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (!active || fields.disabled || !saved?.editable) return;
    const changes = Object.fromEntries(names.map(key => [key, input(key).value.trim()]));
    changes.phone = changes.phone.replace(/[\s()-]/g, '');
    if (!changes.contact) return invalid('contact','Yetkili kişinin adını ve soyadını gir.');
    if (changes.phone && !/^(0|\+90)?[1-9]\d{9}$/.test(changes.phone)) {
      return invalid('phone','Alan koduyla birlikte geçerli bir telefon numarası gir.');
    }
    if (!changes.address) return invalid('address','İşletmenin açık adresini gir.');
    await request({ ...changes, logo, revision:saved.revision, unread:input('unread').checked });
  };
  return {
    load,
    clear() {
      active = false;
      saved = null;
      restore();
      fields.disabled = true;
    },
  };
}
