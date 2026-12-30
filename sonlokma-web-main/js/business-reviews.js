const topics = { taste:'Lezzet', value:'Fiyat', service:'Hizmet', hygiene:'Hijyen', packaging:'Paketleme', pickup:'Teslimat' };
const tones = { positive:'Olumlu', negative:'Olumsuz', neutral:'Nötr' };
const keys = Object.keys(tones);
const count = row => keys.reduce((n,k) => n + row[k], 0);

function node(tag, text, style) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (style) el.className = style;
  return el;
}

function drawSentiment(root, data) {
  const { sentiment, total } = data;
  root.hidden = !total;
  if (!total) return;
  const chart = node('div', null, 'review-chart');
  const ring = node('div', null, 'review-ring');
  ring.setAttribute('aria-hidden', 'true');
  ring.style.setProperty('--good', sentiment.positive / total * 100 + '%');
  ring.style.setProperty('--mixed', (sentiment.positive + sentiment.negative) / total * 100 + '%');
  const center = node('span');
  center.append(node('strong', total), node('small', 'yorum'));
  ring.append(center);
  const legend = node('ul', null, 'review-legend');
  for (const key of keys) {
    const line = node('li');
    const value = sentiment[key];
    line.append(node('i', null, 'review-' + key), node('span', tones[key]),
      node('b', value + ' · %' + (100 * value / total).toLocaleString('tr-TR',{maximumFractionDigits:1})));
    legend.append(line);
  }
  chart.append(ring, legend);
  root.replaceChildren(node('h4','Duygu dağılımı'), chart);
}

function drawCategories(root, data) {
  root.hidden = !data.topics.length;
  if (root.hidden) return;
  const chart = node('div', null, 'review-bars');
  const maximum = Math.max(...data.topics.map(count));
  for (const [topic,label] of Object.entries(topics)) {
    const item = data.topics.find(t => t.topic === topic);
    const row = node('div');
    const heading = node('div', null, 'review-label');
    heading.append(node('strong',label), node('span',item ? count(item) : '—'));
    row.append(heading);
    if (item) {
      const track = node('div',null,'review-track');
      track.setAttribute('aria-hidden','true');
      for (const key of keys) {
        const segment = node('span',null,'review-' + key);
        segment.style.width = 100 * item[key] / maximum + '%';
        track.append(segment);
      }
      const values = keys.filter(k => data.sentiment || k !== 'neutral')
        .map(k => item[k] + ' ' + tones[k].toLocaleLowerCase('tr-TR'));
      row.append(track, node('small', values.join(' · ')));
    }
    chart.append(row);
  }
  root.replaceChildren(node('h4','Konulara göre dağılım'), chart,
    node('small','Bir yorum birden çok konuda değerlendirilebilir.'));
}

export function initReviewAnalysis(shell, client, presentation = false) {
  const view = shell.querySelector('[data-business-view="yorum-analizi"]');
  const get = selector => view.querySelector(selector);
  if (presentation) get('#business-review-comments-title').textContent = 'Kurgusal Yorumlar';
  const button = get('.business-review-comments button');
  const status = get('#business-review-analysis-status');
  const summary = get('#business-review-summary');
  const sentiment = get('#review-sentiment');
  const categories = get('#review-categories');
  const empty = get('.business-review-empty');
  const lists = ['strengths','areas','improvements'];
  let revision = 0, active = false, catalogId;
  const rating = get('.business-review-rating dd');
  async function setCatalogId(id) {
    if (catalogId === id) return;
    catalogId = id;
    rating.textContent = '—';
    if (!id) return;
    try {
      const [, businesses] = await globalThis.loadSonLokmaCatalog();
      const score = businesses.find(b => b.id === id)?.temsiliHarita?.puan;
      if (catalogId === id && Number.isFinite(score) && score >= 1 && score <= 5) {
        rating.textContent = score.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' / 5';
      }
    } catch {
      if (catalogId === id) catalogId = undefined;
    }
  }
  function list(key, values, fallback) {
    const target = get('#business-review-' + key);
    target.replaceChildren(...values.map(value => node('li',value)));
    target.hidden = !values.length;
    target.previousElementSibling.hidden = !!values.length;
    target.previousElementSibling.textContent = fallback;
  }
  function reset(message) {
    sentiment.replaceChildren();
    categories.replaceChildren();
    sentiment.hidden = categories.hidden = true;
    empty.hidden = false;
    summary.textContent = message;
    for (const key of lists) list(key, [], 'Henüz sonuç yok.');
  }
  function render(data) {
    if (data?.version !== 1 || !['summary','insufficient','empty','unclear'].includes(data.status)) throw Error();
    if (data.status === 'empty') {
      reset('Henüz analiz izni verilen bir yorum yok.');
      status.textContent = 'Yorumlar hazır olduğunda analizi yenileyebilirsin.';
      return;
    }
    empty.hidden = false;
    drawSentiment(sentiment, data);
    drawCategories(categories, data);
    const legacy = data.total == null;
    status.textContent = legacy ? 'Yalnızca konu özetleri mevcut. Yorum sayısı ve nötr yorum oranı bilinmiyor.'
      : 'Karışık veya belirsiz ifadeler nötr sayılabilir.';
    if (data.status !== 'summary') {
      summary.textContent = data.status === 'unclear' ? 'Yorumlarda belirgin bir konu bulunamadı.'
        : 'Güçlü yönleri ve önerileri belirlemek için en az ' + data.minimum + ' izinli yorum gerekiyor.';
      return;
    }
    const strongest = data.strengths[0], priority = data.areas[0];
    summary.textContent = [
      legacy ? 'İzinli konu özetleri değerlendirildi.' : data.total + ' yorum incelendi.',
      strongest ? topics[strongest] + ' olumlu geri bildirimlerle öne çıkıyor.' : '',
      priority ? 'İlk olarak ' + topics[priority].toLocaleLowerCase('tr-TR') + ' konusunu ele alabilirsin.'
        : 'Konulara göre olumsuz geri bildirim görülmedi.',
    ].filter(Boolean).join(' ');
    const detail = (key, tone) => topics[key] + ' · ' + data.topics.find(t=>t.topic===key)[tone] +
      ' ' + tones[tone].toLocaleLowerCase('tr-TR') + ' yorum';
    list('strengths', data.strengths.map(k=>detail(k,'positive')), 'Olumlu yorumların öne çıktığı bir konu henüz yok.');
    list('areas', data.areas.map(k=>detail(k,'negative')), 'Belirgin bir gelişim alanı bulunmadı.');
    list('improvements', data.improvements.map(i=>i.action), 'Öneriler için daha fazla yorum gerekiyor.');
  }
  async function refresh() {
    const current = ++revision;
    button.disabled = true;
    status.textContent = 'İzinli yorumlar inceleniyor…';
    reset('Analiz hazırlanıyor…');
    try {
      const { data, error } = await client.functions.invoke('sonlokma-ai', { body:{ task:'review-analysis' } });
      if (revision !== current) return;
      if (error) throw error;
      render(data);
    } catch {
      if (revision !== current) return;
      reset('Analiz sonuçları alınamadı.');
      status.textContent = 'Yorumlar kontrol edilemedi. Lütfen tekrar dene.';
    } finally {
      if (revision === current) {
        button.disabled = false;
        button.textContent = 'Analizi Yenile';
      }
    }
  }
  function clear() {
    active = false;
    revision++;
    reset('Henüz yorum analizi yok.');
    status.textContent = '';
  }
  button.addEventListener('click', refresh);
  return { clear, setCatalogId, show(id) {
    if (id !== 'yorum-analizi') { if (active) clear(); return; }
    if (!active) { active = true; refresh(); }
  }};
}
