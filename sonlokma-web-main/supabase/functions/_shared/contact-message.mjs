import { sender } from './gmail.mjs';

const topics = new Set(['Öneri','Geri Bildirim','Sorun Bildirimi','Sipariş ve Ödeme','Askıda Paket','İptal ve İade','Diğer']);
const address = /^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const encoder = new TextEncoder();
const date = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', dateStyle: 'long', timeStyle: 'medium',
});

export async function sendContact(input, { secret, source, rpc, transport }) {
  const limits = { name:120, email:254, topic:60, heading:120, message:1000 };
  if (!input || Object.keys(input).some(key => !Object.hasOwn(limits, key))) return 'invalid';
  for (const [key, max] of Object.entries(limits)) {
    const value = input[key];
    if (typeof value !== 'string' || !value.trim() || value.length > max ||
      (key === 'message' ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\x00-\x1f\x7f]/).test(value)) return 'invalid';
  }
  const { topic } = input;
  const name = input.name.trim();
  const email = input.email.trim();
  const heading = input.heading.trim();
  const message = input.message.trim();
  if (!topics.has(topic) || !address.test(email) || email.split('@')[0].length > 64 || !/\S\s+\S/u.test(name)) return 'invalid';
  if (!secret || secret.length < 32 || !source) return 'disabled';

  const key = await crypto.subtle.importKey('raw', encoder.encode(secret),
    { name:'HMAC', hash:'SHA-256' }, false, ['sign']);
  async function digest(kind, value) {
    const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode('contact:' + kind + ':' + value));
    return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
  }
  const mailbox = email.toLowerCase();
  const result = await rpc('reserve_contact_message', {
    p_message: await digest('message', JSON.stringify([mailbox, message.normalize().replace(/\s+/g,' ').toLocaleLowerCase('tr-TR')])),
    p_mailbox: await digest('email', mailbox),
    p_source: await digest('ip', source),
  });
  if (result !== 'reserved') return result === 'limited' || result === 'duplicate' ? result : 'error';

  // SMTP yanıtı belirsizse aynı mesajı otomatik olarak tekrar gönderme.
  try {
    const response = await transport.sendMail({
      from: { name:'SonLokma', address:sender }, to:sender, replyTo:{ address:email },
      subject:'SonLokma | Yeni İletişim Mesajı',
      text: [
        'Ad Soyad: ' + name, 'E-posta: ' + email, 'Konu: ' + topic,
        'Mesaj başlığı: ' + heading, 'Gönderim tarihi: ' + date.format(new Date()) + ' (Türkiye saati)',
        '', 'Mesaj:', message,
      ].join('\n'),
    });
    return response.accepted?.length === 1 && response.accepted[0] === sender ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
