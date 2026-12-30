import { serviceRpc } from '../_shared/email-runtime.mjs';
import { verifyResendWebhook } from '../_shared/resend-webhook.mjs';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const body = await request.text();
  if (body.length > 64_000) return new Response(null, { status: 413 });
  if (!await verifyResendWebhook(request.headers, body, Deno.env.get('RESEND_WEBHOOK_SECRET'))) {
    return new Response(null, { status: 401 });
  }
  try {
    const event = JSON.parse(body);
    const status = event.type === 'email.delivered' ? 'delivered' : event.type === 'email.bounced' ? 'bounced' : null;
    if (!status) return new Response(null, { status: 204 });
    const id = event.data?.email_id;
    if (typeof id !== 'string' || !id) return new Response(null, { status: 400 });
    const matched = await serviceRpc()('record_email_delivery', { message_id: id, delivery_status: status });
    return new Response(null, { status: matched ? 204 : 503 });
  } catch {
    return new Response(null, { status: 503 });
  }
});
