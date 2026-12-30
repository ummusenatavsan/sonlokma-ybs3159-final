// Auth bu düzeni statik HTML olarak alır. Sipariş verileri yalnız sunucuda işlenir.
const esc = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const table = 'role="presentation" border="0" cellspacing="0" cellpadding="0"';
const site = 'https://sonlokma.netlify.app';
const signature = 'Günün sonunda, güzel bir fırsat.';

function message({ title, preview, intro, button, href, note, details = [], code, base = site }) {
  const authTemplate = href === '{{ .ConfirmationURL }}';
  const logo = new URL('/assets/image/logo/SonLokma_Yazisiz.png', base).href;
  const rows = details.map(([label,value], i) => `<tr><td style="padding:10px 0;border-top:1px solid #E8DCCC;font:14px/20px Arial,sans-serif;color:#4A2848">
${esc(label)}<br><strong style="font-size:${i === details.length-1 ? 20 : 16}px;overflow-wrap:anywhere">${esc(value)}</strong></td></tr>`).join('\n');
  const html = `<!doctype html>
<html lang="tr" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting"><title>${esc(title)}</title>
<style>@media only screen and (max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}h1{font-size:27px!important;line-height:32px!important}.cta{display:block!important}}</style></head>
<body style="margin:0;padding:0;background:#FFF5E8">
${authTemplate ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(preview)}</div>` : ''}
<table ${table} width="100%" bgcolor="#FFF5E8"><tr><td align="center" style="padding:24px 10px">
<!--[if mso]><table role="presentation" width="560" align="center"><tr><td><![endif]-->
<table ${table} width="100%" bgcolor="#FFFFFF" style="max-width:560px;border-radius:22px;overflow:hidden">
<tr><td class="pad" bgcolor="#4A2848" style="padding:26px 32px 28px;border-radius:22px 22px 0 0;border-bottom:5px solid #FFC93D">
<table ${table}><tr>${authTemplate ? `<td width="62"><img width="52" height="52" src="${esc(logo)}" alt="" style="display:block;border:0"></td>` : ''}
<td style="font:800 26px/30px 'Baloo 2','Trebuchet MS',Arial,sans-serif;color:#FFF5E8;letter-spacing:-1px"><span style="color:#FFC93D">Son</span>Lokma</td></tr></table>
<h1 style="margin:20px 0 0;color:#FFF5E8;font:800 32px/38px 'Baloo 2','Trebuchet MS',Arial,sans-serif;letter-spacing:-0.7px">${esc(title)}</h1>
</td></tr>
<tr><td class="pad" style="padding:28px 32px 26px;color:#4A2848;font:16px/25px 'Nunito Sans',Arial,sans-serif">
<p style="margin:0 0 22px">${esc(intro)}</p>
${code ? `<table ${table} width="100%"><tr><td align="center" bgcolor="#FFF5E8" style="padding:14px;border-radius:14px;color:#4A2848;font:bold 14px/22px Arial,sans-serif">Teslim alma kodun<br><strong style="font:700 29px/38px 'Courier New',monospace;letter-spacing:4px">${code}</strong></td></tr><tr><td height="16"></td></tr></table>` : ''}
${rows ? `<table ${table} width="100%" style="margin-bottom:18px">${rows}</table>` : ''}
${button && href ? `<!--[if mso]><v:roundrect href="${esc(href)}" style="height:50px;v-text-anchor:middle;width:230px" arcsize="50%" fillcolor="#C4422A" stroked="f"><w:anchorlock/><center style="color:#FFF5E8;font:bold 16px Arial,sans-serif">${esc(button)}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><a class="cta" href="${esc(href)}" style="background:#C4422A;color:#FFF5E8;display:inline-block;border-radius:28px;padding:15px 22px;font:bold 16px/22px 'Nunito Sans',Arial,sans-serif;text-decoration:none;text-align:center">${esc(button)}</a><!--<![endif]-->` : ''}
<p style="margin:22px 0 0;font-size:14px;line-height:21px">${esc(note)}</p>
</td></tr>
<tr><td align="center" bgcolor="#FFF5E8" style="padding:18px 12px;border-top:2px solid #FFC93D;font:bold 14px/20px 'Nunito Sans',Arial,sans-serif;color:#4A2848">${signature}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  const text = [title, intro, code && 'Teslim alma kodun ' + code,
    ...details.map(pair => pair.join(' — ')), button && href && button + ' · ' + href, note, signature].filter(Boolean).join('\n\n');
  return { subject: title, html, text };
}

export function orderMailboxMessage(code) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw Error('invalid_code');
  return message({
    title: 'E-posta adresini doğrula',
    preview: 'SonLokma e-posta doğrulama kodun.',
    intro: 'Bu kodu 5 dakika içinde SonLokma sipariş ekranına gir.',
    details: [['Tek kullanımlık e-posta doğrulama kodun', code]],
    note: 'Bu kodu kimseyle paylaşma. İsteği sen göndermediysen bu e-postayı dikkate alma.'
  });
}

export function donorCodeMessage(code) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw Error('invalid_code');
  return message({
    title: 'Gönüllü e-posta doğrulama kodun',
    preview: 'Askıda Paket için e-posta adresini doğrula.',
    intro: 'Askıda Paket işlemine devam etmek için aşağıdaki kodu gir.',
    details: [['Tek kullanımlık doğrulama kodun', code]],
    note: 'Kodu kimseyle paylaşma. Bu isteği sen göndermediysen e-postayı dikkate alma.'
  });
}

export function studentDecision(event) {
  const title = {
    verification_approved: 'Öğrenci başvurun onaylandı',
    verification_rejected: 'Öğrenci başvurun onaylanmadı',
    verification_resubmit_required: 'Yeni bir test belgesi gerekiyor',
  }[event];
  if (!title) throw Error('invalid_decision');
  return message({ title, preview: 'SonLokma öğrenci başvurunun sonucu hazır.',
    intro: 'Başvurunun ayrıntılarını hesabında inceleyebilirsin.',
    button: 'Hesabıma Git', href: site + '/hesabim.html',
    note: 'Bu sonuç yalnızca SonLokma sunum ortamındaki test başvurun için geçerlidir.' });
}

export const authMessages = {
  confirmation: message({
    title: 'SonLokma’ya Hoş Geldin',
    preview: 'SonLokma ailesine katıldığın için teşekkürler.',
    intro: 'Aramıza hoş geldin! Gün sonunda kalan lezzetleri öğrencilerle buluşturuyor, gıda israfını birlikte azaltıyoruz.',
    note: 'Bu hesabı sen oluşturmadıysan e-postayı dikkate alma.'
  }),
  recovery: message({
    title: 'Yeni şifreni oluştur',
    preview: 'SonLokma hesabın için şifre yenileme talebi aldık.',
    intro: 'Şifreni yenilemek için aşağıdaki düğmeyi kullan. Bağlantıyı, talebi gönderdiğin cihazda ve aynı tarayıcıda aç.',
    button: 'Yeni Şifre Oluştur', href: '{{ .ConfirmationURL }}',
    note: 'Bu bağlantı tek kullanımlıktır. Süresi dolduysa yeni bir bağlantı iste. Talebi sen göndermediysen işlem yapmana gerek yok.'
  })
};

const money = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('tr-TR', { timeZone:'Europe/Istanbul',dateStyle:'long',timeStyle:'short' });
const price = cents => money.format(cents / 100) + ' TL';
const line = v => typeof v === 'string' && v.trim() && !/[\r\n]/.test(v);
const cents = v => Number.isSafeInteger(v) && v >= 0;

// REV-46 sunucusunun sipariş sonucu modeli. Bu fonksiyon olay oluşturmaz veya göndermez.
export function orderMessage(order, business, siteUrl) {
  const support = order?.type === 'askida-paket';
  const simulation = support && order?.status === 'simulation';
  const preview = order?.type === 'paket-ayirt' && order.status === 'simulation' &&
    (order.recipientEmail === 'student@example.invalid' || order.is_demo === true) && order.pickup?.source === 'server';
  const discount = order?.couponDiscountKurus ?? 0;
  if ((!simulation && !preview && order?.status !== 'confirmed') || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(order.id)
      || (!support && order.type !== 'paket-ayirt')
      || (!support && (order.pickup?.source === 'simulation' || typeof order.pickup?.code !== 'string' || !/^\d{6}$/.test(order.pickup.code)))
      || ![order.name,order.number,order.packageName,order.businessId,business?.ad,business?.adres].every(line)
      || business.id !== order.businessId || !business.urunIdleri?.includes(order.productId)
      || (!simulation && !preview && business.adresDogrulamaDurumu !== 'doğrulandı')
      || !Number.isSafeInteger(order.quantity) || order.quantity < 1 || !cents(order.totalKurus) || !cents(discount)
      || (!support && (!Number.isFinite(Date.parse(order.pickupAt)) || !/(Z|[+-]\d\d:\d\d)$/.test(order.pickupAt))))
    throw new Error('invalid_order_confirmation');
  const base = new URL(siteUrl);
  if (base.origin !== site || base.username || base.password) throw new Error('invalid_base_url');
  const details = [
    ['Sipariş numarası',order.number],['Paket',order.packageName + ' · ' + order.quantity + ' adet'],
    ['İşletme',business.ad],[preview ? 'Konum (teslimat yapılmaz)' : 'İşletme adresi',business.adres],
    ...(!support ? [['Teslim alma tarihi ve saati',date.format(new Date(order.pickupAt)).replace(':','.')]] : []),
  ];
  if (discount) details.push(['Kupon indirimi','−' + price(discount)]);
  details.push([support ? 'Toplam destek tutarı' : 'Toplam sipariş tutarı',price(order.totalKurus)]);
  if (simulation) return message({
    title: 'Askıda Paket özeti',
    preview: 'Paket seçimin ve işlem ayrıntıların.',
    intro: 'İlgin için teşekkürler. Bu işlemde ücret alınmadı.',
    details: details.filter(([label]) => label !== 'İşletme adresi'),
    note: 'Bağış toplanmadı. Teslimat yapılmaz.'
  });
  return message({
    title: preview ? 'Sipariş özeti' : support ? 'Askıda paketini oluşturduk!' : 'Siparişini aldık!',
    preview: preview ? 'Sunum siparişi · Ödeme ve teslimat yapılmaz.' : support ? 'Desteğin için teşekkürler.' : 'Sipariş bilgilerin ve teslim alma kodun bu e-postada.',
    intro: 'Merhaba ' + order.name.trim() + '! ' + (preview ? 'Paket seçimini aşağıda inceleyebilirsin.' : support ? 'Bir öğrencinin sofrasına katkıda bulundun. Desteğin için teşekkürler.' : 'Paketini aşağıdaki saatte işletmeden alabilirsin. Afiyet olsun!'),
    code: support ? null : order.pickup.code, details,
    button: 'Siparişimi Görüntüle', href: new URL('/siparis-sonucu.html?sonuc=' + order.id, base).href,
    note: preview ? 'Ücret alınmadı. Bu kod yalnızca akademik sunum içindir. Ürün teslim edilmez.' : support ? 'Teslim alma kodu yalnızca paketten yararlanan öğrenciyle paylaşılır.' : 'Kodunu yalnızca paketini teslim alırken işletme görevlisine göster.'
  });
}
