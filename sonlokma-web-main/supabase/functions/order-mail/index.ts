import nodemailer from 'npm:nodemailer@10.6.7';
import { gmailPayload, gmailTransport } from '../_shared/gmail.mjs';
import { serviceRpc } from '../_shared/email-runtime.mjs';

Deno.serve(async request => {
  const origin = 'https://sonlokma.netlify.app';
  const headers = {
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Cache-Control': 'no-store',
  };
  const reply = (status: string, http = 200) => Response.json({ status }, { status: http, headers });
  if (request.headers.get('origin') !== origin) return reply('forbidden', 403);
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  if (request.method !== 'POST') return reply('invalid', 405);
  const base = Deno.env.get('SUPABASE_URL');
  if (base !== 'https://noadlfacwtrboclbwtil.supabase.co' || Deno.env.get('EMAIL_ENABLED') !== 'true'
      || Deno.env.get('GMAIL_TEST_ONLY') === 'true') return reply('unavailable', 503);
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return reply('unauthorized', 401);
  try {
    const response = await fetch(base + '/auth/v1/user', {
      headers: { authorization, apikey: Deno.env.get('SUPABASE_ANON_KEY')! },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return reply('unauthorized', 401);
    const user = await response.json();
    if (user.is_anonymous || !user.id) return reply('forbidden', 403);
    if (Number(request.headers.get('content-length')) > 1024) return reply('invalid', 413);
    const { booking, action, code } = await request.json();
    if (!['status','send','verify'].includes(action) || !/^[a-f0-9-]{36}$/.test(booking)
        || (action === 'verify' && (typeof code !== 'string' || !/^\d{6}$/.test(code)))) return reply('invalid', 400);
    const job = await serviceRpc()('order_mail_check', {
      member_id: user.id, booking, action_name: action, supplied: action === 'verify' ? code : null,
    });
    if (job.status !== 'send') return reply(job.status);
    if (job.email !== user.email) return reply('unavailable', 409);
    const transport = gmailTransport(nodemailer.createTransport, Deno.env.get('GMAIL_APP_PASSWORD'));
    const info = await transport.sendMail(gmailPayload({ ...job, event: 'order_mail_check' }));
    return reply(info.accepted?.length === 1 && info.accepted[0] === job.email ? 'pending' : 'failed');
  } catch {
    return reply('unavailable', 503);
  }
});
