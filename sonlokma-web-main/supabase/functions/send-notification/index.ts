import nodemailer from 'npm:nodemailer@10.6.7';
import { gmailTransport, processGmail, gmailPayload, sendWelcome } from '../_shared/gmail.mjs';
import { serviceRpc } from '../_shared/email-runtime.mjs';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const expected = Deno.env.get('EMAIL_WORKER_SHA256');
  const auth = request.headers.get('authorization') ?? '';
  if (!expected || !/^Bearer [a-f0-9]{64}$/.test(auth)) return new Response(null, { status: 401 });
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(auth.slice(7)));
  const digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  if (digest !== expected) {
    return new Response(null, { status: 401 });
  }
  const project = Deno.env.get('SUPABASE_URL')?.replace(/\/$/, '');
  const site = project === 'https://noadlfacwtrboclbwtil.supabase.co';
  const restricted = Deno.env.get('GMAIL_TEST_ONLY') === 'true';
  // Yanlış proje veya çalışma kipi eski kuyruğu gönderime açamaz.
  if (site ? restricted || Deno.env.get('EMAIL_ENABLED') !== 'true'
           : project !== 'https://mccgilmqawkjczqntjui.supabase.co' || !restricted) {
    return Response.json({ result: 'disabled' });
  }
  let testId = Deno.env.get('EMAIL_TEST_EVENT_ID');
  const testRecipient = Deno.env.get('EMAIL_TEST_RECIPIENT');
  if ((restricted ? !testRecipient : Boolean(testId) !== Boolean(testRecipient)) ||
      (testId && !/^[a-f0-9-]{36}$/i.test(testId))) {
    return new Response(null, { status: 503 });
  }
  try {
    if (restricted && !testId) {
      testId = await nextTestEvent(testRecipient);
      if (!testId) return Response.json({ result: 'idle' });
    }
    const transport = gmailTransport(nodemailer.createTransport, Deno.env.get('GMAIL_APP_PASSWORD'));
    if (site) {
      if (restricted || testId) return Response.json({ result: 'disabled' });
      const rpc = serviceRpc();
      const job = await rpc('claim_site_mail', {});
      if (!job) return Response.json({ result: 'idle' });
      if (job.event !== 'order_confirmation') {
        const result = await sendWelcome(job, rpc, transport);
        return Response.json({ result });
      }
      // Belirsiz SMTP sonucunda aynı kodu otomatik olarak ikinci kez gönderme.
      const mail = gmailPayload(job);
      const info = await transport.sendMail(mail);
      const accepted = info.accepted?.length === 1 && info.accepted[0] === job.email;
      await rpc('finish_site_receipt', { receipt: job.key, accepted });
      return Response.json({ result: accepted ? 'accepted' : 'failed' });
    }
    const result = await processGmail({ rpc: serviceRpc(), transport, testId, testRecipient });
    return Response.json({ result });
  } catch {
    return new Response(null, { status: 503 });
  }
});

// İzin dışındaki kayıtları kuyruktan almadan bırak. Gönderimden önce alıcı tekrar doğrulanır.
async function nextTestEvent(recipient?: string) {
  const base = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !key || !recipient || !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(recipient)) {
    throw new Error('test_configuration_missing');
  }
  const url = new URL('/rest/v1/email_events', base);
  url.search = new URLSearchParams({
    select: 'id', recipient_email: 'eq.' + recipient, gmail_welcome: 'eq.true',
    status: 'eq.pending', next_retry_at: 'lte.' + new Date().toISOString(),
    order: 'created_at.asc,id.asc', limit: '1',
  }).toString();
  const response = await fetch(url, {
    headers: { apikey: key, Authorization: 'Bearer ' + key },
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('test_queue_unavailable');
  return (await response.json())[0]?.id as string | undefined;
}
