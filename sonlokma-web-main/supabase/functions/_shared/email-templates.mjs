import { orderMessage } from './transactional-email.mjs';

export const eventLabels = Object.freeze({
  student_registered: 'Yeni öğrenci üyeliği',
  business_registered: 'Yeni işletme üyeliği',
  verification_submitted: 'Yeni öğrenci doğrulama talebi',
  verification_approved: 'Öğrenci hesabı doğrulandı',
  verification_rejected: 'Öğrenci başvurusu reddedildi',
  verification_resubmit_required: 'Yeni öğrenci belgesi istendi',
  business_approved: 'İşletme üyeliği etkin',
  business_rejected: 'İşletme üyeliği etkin değil',
  business_suspended: 'İşletme hesabı askıya alındı',
});

const adminEvents = new Set(['student_registered', 'business_registered', 'verification_submitted']);
const slogan = 'Günün sonunda, güzel bir fırsat.';
const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Istanbul',
});

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
}

function cleanLine(value, fallback) {
  return String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim() || fallback;
}

export function recipientFor(job, adminEmail) {
  return adminEvents.has(job.event) ? adminEmail : job.source?.email;
}

export { orderMessage as renderOrderConfirmation };

export function renderEmail(job, siteUrl) {
  const root = new URL(siteUrl);
  if (root.protocol !== 'https:' || root.username || root.password || root.search || root.hash
      || /^(localhost|127\.|\[)/i.test(root.hostname)) throw new Error('invalid_base_url');
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  const source = job.source ?? {};
  const name = cleanLine(source.name, 'SonLokma üyesi');
  const business = cleanLine(source.business, 'İşletmeniz');
  const firstName = name.split(' ')[0];
  const timestamp = Date.parse(job.created_at);
  const date = Number.isFinite(timestamp) ? dateFormat.format(new Date(timestamp)) : '';
  const emailStatus = source.email_verified ? 'Doğrulandı' : 'Doğrulanmadı';
  let subject;
  let paragraph;
  let details = [];
  let action = ['İletişime Geç', 'iletisim.html'];
  switch (job.event) {
    case 'student_registered':
      subject = 'Yeni Öğrenci Üyeliği — ' + name;
      paragraph = name + ' adlı kullanıcı SonLokma’ya üye oldu.';
      details = [['Ad soyad', name], ['Üniversite', source.institution ?? 'Belirtilmedi'],
        ['Kayıt tarihi', date], ['E-posta doğrulaması', emailStatus], ['Öğrenci doğrulaması', 'Belge bekleniyor']];
      action = ['Yönetim Paneline Git', 'admin.html'];
      break;
    case 'business_registered':
      subject = 'Yeni İşletme Üyeliği — ' + business;
      paragraph = business + ' adlı işletme SonLokma kaydını tamamladı.';
      details = [['İşletme', business], ['Kategori', source.category ?? 'Belirtilmedi'],
        ['Kayıt tarihi', date], ['E-posta doğrulaması', emailStatus]];
      action = ['Yönetim Paneline Git', 'admin.html'];
      break;
    case 'verification_submitted':
      subject = 'Yeni Öğrenci Doğrulama Talebi';
      paragraph = name + ' adlı kullanıcının öğrenci doğrulama başvurusu inceleme bekliyor.';
      details = [['Başvuru tarihi', date], ['Başvuru referansı', source.request_id]];
      action = ['Yönetim Paneline Git', 'admin.html'];
      break;
    case 'verification_approved':
      subject = 'Öğrenci Hesabın Doğrulandı!';
      paragraph = 'Merhaba ' + firstName + '! Öğrenci doğrulama başvurun onaylandı. Artık öğrencilere özel fırsatları keşfedebilirsin.';
      action = ['Fırsatları Keşfet', 'firsatlar.html'];
      break;
    case 'verification_rejected':
      subject = 'Öğrenci Doğrulama Başvurun';
      paragraph = 'Merhaba ' + firstName + '. Başvurunu inceleme sonucunda onaylayamadık. Ayrıntıları ve yeniden başvuru seçeneklerini öğrenmek için bize ulaşabilirsin.';
      break;
    case 'verification_resubmit_required':
      subject = 'Yeni Öğrenci Belgesi Gerekiyor';
      paragraph = 'Merhaba ' + firstName + '. Öğrenci durumunu doğrulayabilmemiz için güncel ve okunaklı bir belgeye ihtiyacımız var. Yeniden başvuru konusunda destek almak için bize ulaşabilirsin.';
      break;
    case 'business_approved':
      subject = 'İşletme Üyeliğiniz Etkin';
      paragraph = business + ' için SonLokma üyeliğiniz etkin. Hesabınızla ilgili sorularınız varsa bize ulaşabilirsiniz.';
      break;
    case 'business_rejected':
      subject = 'İşletme Üyeliğiniz Hakkında';
      paragraph = business + ' için SonLokma üyeliğiniz etkin değil. Hesap durumunuzla ilgili ayrıntıları öğrenmek için bize ulaşabilirsiniz.';
      break;
    case 'business_suspended':
      subject = 'İşletme Hesabınız Askıya Alındı';
      paragraph = business + ' için açtığınız işletme hesabı askıya alındı. Durumla ilgili bilgi almak için bize ulaşabilirsiniz.';
      break;
    case 'order_confirmation':
      return orderMessage(source, source.catalog_business, siteUrl);
    default:
      throw new Error('unsupported_event');
  }

  const href = new URL(action[1], root).href;
  const logo = new URL('assets/image/logo/SonLokma_Yazisiz.png', root).href;
  const htmlDetails = details.map(([label, value]) =>
    '<p style="margin:6px 0"><strong>' + escapeHtml(label) + '</strong> · ' + escapeHtml(value) + '</p>').join('');
  const text = [subject, paragraph, ...details.map(([label, value]) => label + ' — ' + (value ?? '')),
    action[0] + ' · ' + href, slogan].join('\n\n');
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#FFF5E8;color:#4A2848;font-family:'Nunito Sans',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left">
<tr><td style="background:#4A2848;color:#FFF5E8;padding:22px 24px">
<img src="${escapeHtml(logo)}" width="56" alt="" style="display:block;border:0"><strong style="font-size:20px">SonLokma</strong></td></tr>
<tr><td style="padding:24px">
<h1 style="font-family:'Baloo 2','Trebuchet MS',Arial,sans-serif;font-size:26px;line-height:1.2;margin:0 0 16px">${escapeHtml(subject)}</h1>
<p style="line-height:1.5;margin:0 0 16px">${escapeHtml(paragraph)}</p>${htmlDetails}
<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 18px;background:#C4422A;color:#FFF5E8;font-weight:bold;text-decoration:none;border-radius:8px">${escapeHtml(action[0])}</a></p>
</td></tr><tr><td style="border-top:3px solid #FFC93D;padding:18px 24px">${slogan}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: 'SonLokma | ' + subject, html, text };
}

