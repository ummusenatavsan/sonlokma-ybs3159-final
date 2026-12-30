import { watchAvailability } from './orders.js';
import { getMembershipClient } from './supabase-client.js';
import { supabaseConfig } from './config.js';

const messages = { error: 'İşlem doğrulanamadı. Lütfen tekrar dene.' };

async function mountOffers(section) {
  const client = await getMembershipClient();
  const info = section.querySelector('[role=status]');
  const grid = section.querySelector('.opportunity-grid');
  let signature, pending = false, feedback = '', channel, user;
  const dialog = document.getElementById('paket-detayi');
  function clear() {
    if (dialog.open && dialog.dataset.donation) dialog.close();
    signature = undefined;
    feedback = info.textContent = '';
    grid.replaceChildren();
    section.hidden = true;
  }
  async function reserve(item, name, button, pickup) {
    if (pending) return;
    pending = button.disabled = true;
    const owner = user;
    try {
      const rpc = Array.isArray(supabaseConfig.testStudents) && supabaseConfig.confirmedPickupTestEnabled === true
        ? 'sonlokma_sunum_claim_test_v1' : 'student_donation_v1';
      const { data } = await client.rpc(rpc, { selection: item.id, pickup });
      if (owner !== user) return;
      if (data?.status === 'reserved') {
        feedback = name + ' senin için ayrıldı. Bu ön izlemede gerçek teslimat yapılmaz.';
        globalThis.notifyPackageChange?.();
      } else {
        feedback = data?.status?.endsWith('_limit') ? 'Paket hakkın doldu.'
          : data?.status === 'pickup' ? 'Seçtiğin saat artık uygun değil. Yeni bir saat seç.'
          : data?.status === 'unavailable' ? 'Bu paket artık müsait değil.' : messages.error;
      }
    } catch {
      if (owner === user) feedback = messages.error;
    } finally {
      pending = button.disabled = false;
      info.textContent = feedback;
      dispatchEvent(new Event('package-rights-changed'));
    }
  }
  function card(item, product, shop) {
    const article = document.createElement('article');
    article.className = 'opportunity-card';
    article.innerHTML = `<button class="opportunity-card__media opportunity-card__image-trigger" type="button"
        aria-haspopup="dialog" aria-controls="paket-detayi"><img alt=""></button>
      <div class="opportunity-card__body">
        <span class="opportunity-category">Askıda Paket</span>
        <h3></h3><strong></strong><p class="opportunity-price">0 TL</p>
        <button class="button button--primary" type="button">Askıda Paketi Ayır</button>
      </div>`;
    article.querySelector('img').src = product.gorsel;
    article.querySelector('h3').textContent = product.ad;
    article.querySelector('strong').textContent = shop.ad;
    article.dataset.donation = item.id;
    article.querySelector('button').setAttribute('aria-label', product.ad + ' paketinin detaylarını gör');
    const button = article.querySelector('.button--primary');
    const donation = { ...item, claim: pickup => reserve(item, product.ad, button, pickup) };
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'paket-detayi');
    for (const trigger of article.querySelectorAll('[aria-haspopup]')) {
      trigger.onclick = () => trigger.dispatchEvent(new CustomEvent('donation-details', {
        bubbles: true, detail: { product, shop, donation },
      }));
    }
    return article;
  }
  async function read() {
    if (!user) return null;
    const owner = user;
    const { data, error } = await client.rpc('student_donation_v1', { selection: null });
    if (error || data?.status !== 'list') return null;
    const key = JSON.stringify(data.items);
    if (key === signature) return { key, owner };
    const cards = [];
    if (data.items.length) {
      const [products, shops] = await globalThis.loadSonLokmaCatalog();
      for (const item of data.items) {
        const product = products.find(p => p.id === item.productId);
        const shop = shops.find(b => b.id === product?.isletmeId);
        if (shop && Date.parse(item.startsAt) <= Date.parse(item.endsAt)) cards.push(card(item, product, shop));
      }
    }
    return { key, cards, owner };
  }
  function render(result) {
    if (!result || result.owner !== user) return clear();
    if (result.cards) {
      signature = result.key;
      const existing = new Map([...grid.children].map(card => [card.dataset.donation, card]));
      const cards = result.cards.map(card => existing.get(card.dataset.donation) || card);
      if (dialog.open && dialog.dataset.donation && !cards.some(card => card.dataset.donation === dialog.dataset.donation)) {
        dialog.close();
      }
      grid.replaceChildren(...cards);
    }
    section.hidden = false;
    info.textContent = feedback || (grid.childElementCount ? 'Bu paketleri ücretsiz ayırabilirsin.' : 'Şu anda askıda paket yok.');
  }
  const refresh = () => dispatchEvent(new Event('package-rights-changed'));
  watchAvailability(read, render);
  client.auth.onAuthStateChange((event, session) => {
    const next = session?.user?.id;
    if (next === user) return;
    user = next;
    clear();
    setTimeout(() => {
      if (next !== user) return;
      if (channel) client.removeChannel(channel);
      channel = user && client.channel('askida-firsatlar')
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'donation_refresh' }, refresh)
        .subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
      refresh();
    }, 0);
  });
}

const offers = document.getElementById('askida-paketler');
if (offers) mountOffers(offers).catch(() => { offers.hidden = true; });
