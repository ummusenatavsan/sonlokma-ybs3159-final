import { authMessages, orderMailboxMessage, orderMessage, donorCodeMessage, studentDecision } from './transactional-email.mjs';

export const sender = globalThis.Deno?.env.get('SONLOKMA_MAIL_FROM') || 'demo@example.invalid';
const singleAddress = /^[a-z0-9._%+\-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

export function gmailTransport(createTransport, password) {
  const pass = password?.replace(/\s/g, '');
  if (!pass || !/^[a-zA-Z0-9]{16}$/.test(pass)) throw new Error('gmail_configuration_missing');
  return createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: sender, pass }, tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 25000,
    disableFileAccess: true, disableUrlAccess: true
  });
}

// Yalnız sunucunun oluşturduğu kuyruk kaydı. İstek gövdesinden alıcı veya içerik alınmaz.
export function gmailPayload(job) {
  if (!singleAddress.test(job.email ?? '') || typeof job.email !== 'string'
      || !/^[a-f0-9-]{36}$/i.test(job.key)) throw new Error('invalid_recipient');
  let content;
  if (['student_registered','business_registered'].includes(job.event)) {
    content = authMessages.confirmation;
  } else if (['verification_approved','verification_rejected','verification_resubmit_required'].includes(job.event)) {
    content = studentDecision(job.event);
  } else if (job.event === 'order_mail_check') {
    content = orderMailboxMessage(job.code);
  } else if (job.event === 'donor_verification') {
    content = donorCodeMessage(job.code);
  } else if (job.event === 'order_confirmation') {
    // REV-46: güvenilir sunucu kaydındaki alıcı eşlemesi zorunludur.
    if (job.recipientOwnershipVerified !== true || job.order?.recipientEmail !== job.email)
      throw new Error('unverified_recipient');
    content = orderMessage(job.order, job.business, 'https://sonlokma.netlify.app');
  } else throw new Error('unsupported_event');
  const verification = job.event === 'order_mail_check' || job.event === 'donor_verification';
  const message = verification
    ? { subject: 'SonLokma · ' + content.subject, text: content.text }
    : content;
  // İleti kimliğini SMTP istemcisi her gönderim için ayrı üretir.
  return { ...message, from: { name: 'SonLokma', address: sender }, to: job.email };
}

export async function processGmail({ rpc, transport, testId, testRecipient }) {
  const job = await rpc('claim_gmail_welcome', { only_event: testId || null });
  return sendWelcome(job, rpc, transport, testId, testRecipient);
}

export async function sendWelcome(job, rpc, transport, testId = null, testRecipient = null) {
  if (!job) return 'idle';
  const lease = { event_id: job.id, token: job.lease };
  async function finish(outcome, message_id = null) {
    if (!await rpc('finish_email_event', { ...lease, outcome, message_id })) throw new Error('lease_lost');
    return outcome;
  }
  if (testId && (job.id !== testId || job.email !== testRecipient)) return finish('configuration_changed');
  let mail;
  try { mail = gmailPayload(job); } catch { return finish('recipient_unavailable'); }
  let response;
  try {
    response = await transport.sendMail(mail);
  } catch (error) {
    // Yalnız kesin SMTP 4xx yanıtında veya bağlantı kurulamadığında yeniden dene.
    const retry = (error.responseCode >= 400 && error.responseCode < 500)
      || ['EDNS','ECONNECTION'].includes(error.code) && error.command === 'CONN';
    if (!retry && !error.responseCode) throw new Error('smtp_unknown');
    return finish(retry ? 'temporary' : 'provider_rejected');
  }
  if (response.accepted?.length !== 1 || response.accepted[0] !== job.email) return finish('provider_rejected');
  return finish('accepted', response.messageId);
}
