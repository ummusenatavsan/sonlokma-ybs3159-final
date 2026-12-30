import { getMembershipClient } from './supabase-client.js';

export async function readRights() {
  const client = await getMembershipClient();
  const { data, error } = await client.rpc('package_rights_v1');
  if (error || !data?.catalog || !Number.isFinite(Date.parse(data.resetAt)) ||
    ![data.day, data.week, data.perOrder, data.dailyLimit, data.perShop, data.claims,
      ...Object.values(data.catalog)].every(n => Number.isSafeInteger(n) && n >= 0)) throw Error();
  return data;
}

export function allowance(rights, shop) {
  const available = Math.min(rights.day, rights.week);
  const business = Math.max(0, rights.perShop - (rights.catalog[shop] ?? 0));
  const max = Math.min(available, business, rights.perOrder);
  const message = !rights.week ? 'Haftalık paket hakkın doldu. Pazartesi saat 00.00’da yenilenecek.'
    : !rights.day ? 'Günlük paket hakkın doldu. Saat 00.00’da yenilenecek.'
    : !business ? 'Bu işletmedeki günlük hakkın doldu. Başka bir işletme seçebilirsin.'
    : 'Bu siparişte en fazla ' + max + ' paket alabilirsin.';
  return { max, available, message };
}

export function watchRights(render) {
  let timer, revision = 0;
  async function refresh() {
    const current = ++revision;
    clearTimeout(timer);
    let rights;
    try { rights = await readRights(); } catch { /* Hak doğrulanmadan işlem yapılmaz. */ }
    if (revision !== current) return;
    render(rights);
    const delay = rights ? Date.parse(rights.resetAt) - Date.now() : 60000;
    timer = setTimeout(refresh, Math.max(1000, Math.min(delay + 500, 86400000)));
  }
  addEventListener('focus', refresh);
  addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  addEventListener('hashchange', refresh);
  addEventListener('package-rights-changed', refresh);
  getMembershipClient().then(client => client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(refresh, 0);
  })).catch(() => {});
  refresh();
}

export function showDailyRights(panel) {
  watchRights(rights => {
    const title = panel.querySelector('strong');
    const info = panel.querySelector('p');
    if (!rights?.personal) {
      title.textContent = 'Paket hakkın doğrulanamadı.';
      info.textContent = '';
      return;
    }
    const { available, message } = allowance(rights);
    title.textContent = available + ' / ' + rights.dailyLimit + ' paket kaldı';
    info.textContent = (available ? 'Bu hafta kalan paket hakkın ' + rights.week + '.' : message) +
      ' Bugün Askıda Paket’ten alabileceğin paket sayısı ' + Math.min(available, rights.claims) + '.';
  });
}
