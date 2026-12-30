import { getMembershipClient } from './supabase-client.js';

const errors = {
  coupon: 'Bu kupon hesabında kullanıma açık değil.',
  cancelled: 'Bu sipariş iptal edildi.',
  restricted: 'Paket ayırtmak için öğrenci hesabınla giriş yap.',
  unavailable: 'Seçilen paket, adet veya teslim saati artık müsait değil.',
  price: 'Paketin fiyatı değişti. Güncel fiyatı kontrol etmek için paket seçimine dön.',
  conflict: 'Bu işlem daha önce farklı bir seçimle tamamlandı.',
  day_limit: 'Günlük paket hakkın doldu.',
  week_limit: 'Haftalık paket hakkın doldu.',
  shop_limit: 'Bu işletmedeki günlük paket sınırını aştın.',
  order_limit: 'Siparişteki paket sayısı tek sipariş sınırını aşıyor.',
  limit: 'Bu seçim kalan paket hakkını aşıyor.',
};

export async function checkout(product, quantity, pickup, key = null, code = null, isolated = false) {
  const client = await getMembershipClient();
  const { data, error } = await client.rpc(isolated ? 'sonlokma_sunum_reserve_test_v1' : 'student_checkout_v1', {
    sku: product.id, shop_key: product.isletmeId, units: quantity,
    expected_price: Math.round(product.fiyat * 100), pickup, request_key: key, ...(!isolated && { coupon_code: code }),
  });
  if (!error && data?.status === (key ? 'created' : 'ready')) return data;
  return { message: errors[data?.status] || (error?.code === '42501' ? errors.restricted :
    'Sipariş doğrulanamadı. Lütfen tekrar dene.') };
}

export const pickupLabels = Object.freeze({
  awaiting_pickup: 'Teslim Alma Bekleniyor',
  ready: 'Teslim Almaya Hazır',
  picked_up: 'Teslim Edildi',
  simulated_pickup: 'Eski teslim simülasyonu',
});

export const isOpenOrder = status => ['awaiting_pickup', 'ready', 'active', 'reserved'].includes(status);

// Sunucu saatine göre bir sonraki teslim anında sorgula. Kodla teslimatları da izle.
export function watchPickups(refresh, visible) {
  let timer;
  let running = false;
  let repeat = false;
  async function run() {
    if (document.hidden || !visible()) return;
    if (running) { repeat = true; return; }
    clearTimeout(timer);
    running = true;
    let delay = 5000;
    try {
      const due = await refresh();
      if (Number.isFinite(due)) delay = Math.max(100, Math.min(delay, due - performance.now()));
    } finally {
      running = false;
      timer = setTimeout(run, repeat ? 0 : delay);
      repeat = false;
    }
  }
  for (const event of ['focus', 'hashchange', 'pageshow', 'package-rights-changed']) addEventListener(event, run);
  document.addEventListener('visibilitychange', run);
  queueMicrotask(run);
  return run;
}

export async function myOrders(client, selection = null) {
  const { data, error } = await client.rpc('my_orders_v1', { selection });
  if (error || !Array.isArray(data)) throw Error('orders_unavailable');
  let next = Infinity;
  for (const row of data) {
    const serverTime = Date.parse(row.serverTime);
    delete row.serverTime;
    if (!isOpenOrder(row.status)) continue;
    const pickup = Date.parse(row.pickupAt);
    const remaining = pickup - (Number.isFinite(serverTime) ? serverTime : Date.now());
    if (!Number.isFinite(remaining)) continue;
    // Eski sunucu sürümünden gelen açık siparişleri de aynı etiketlerle göster.
    if (row.status !== 'ready') row.status = remaining > 0 ? 'awaiting_pickup' : 'ready';
    if (remaining > 0) next = Math.min(next, remaining);
  }
  Object.defineProperty(data, 'nextPickup', { value: performance.now() + next });
  return data;
}

export async function orderResult(id) {
  const [row] = await myOrders(await getMembershipClient(), id);
  if (!row || row.type !== 'paket-ayirt' || !row.studentView) throw Error('order_unavailable');
  return {
    version: 1, status: 'simulation', type: row.type, productId: row.productId,
    businessId: row.catalogBusinessId, business: row.business, packageName: row.packageName,
    quantity: row.quantity, number: row.number, pickupAt: row.pickupAt,
    couponDiscountKurus: row.couponDiscountKurus ?? 0, totalKurus: row.totalKurus, cancelled: row.status === 'cancelled',
    delivered: row.status === 'picked_up', legacySimulation: row.status === 'simulated_pickup',
    pickup: row.pickupCode ? { source: 'server', code: row.pickupCode } : null,
  };
}

export async function publishedPackages() {
  const { data, error } = await (await getMembershipClient()).rpc('published_catalog_v1');
  if (error || !Array.isArray(data)) throw Error('catalog');
  return data;
}

export async function availablePackages() {
  if(location.pathname.startsWith('/sonlokma-web-main/') && ['localhost','127.0.0.1'].includes(location.hostname)){
    const {packages}=await (await fetch('/api/demo/packages')).json();
    return Object.fromEntries(packages.map(p=>[p.id,p.shop]));
  }
  const { data, error } = await (await getMembershipClient()).rpc('available_packages_v1');
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) throw Error('availability');
  return data;
}

// Açık sekmelerde satış aralığı bitişlerini de yakala. Eski yanıt yeni durumu ezmesin.
export function watchAvailability(read, render, enabled = () => true) {
  let version = 0;
  async function refresh() {
    const current = ++version;
    if (!enabled()) return;
    const data = await read().catch(() => null);
    if (current === version && enabled()) render(data);
  }
  for (const event of ['focus', 'pageshow', 'hashchange', 'package-rights-changed']) {
    window.addEventListener(event, refresh);
  }
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('sonlokma-packages');
    channel.onmessage = refresh;
    window.addEventListener('pagehide', event => { if (!event.persisted) channel.close(); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, 10000);
  refresh();
}

