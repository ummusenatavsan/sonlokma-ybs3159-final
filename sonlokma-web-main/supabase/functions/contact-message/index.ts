import nodemailer from 'npm:nodemailer@10.6.7';
import { sendContact } from '../_shared/contact-message.mjs';
import { serviceRpc } from '../_shared/email-runtime.mjs';
import { gmailTransport } from '../_shared/gmail.mjs';

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  if (origin !== 'https://sonlokma.netlify.app' && origin !== 'http://127.0.0.1:5500') {
    return new Response(null, { status: 403 });
  }
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization,apikey,x-client-info,content-type',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  };
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  const reply = (status: string) => Response.json({ status }, { headers });
  if (request.method !== 'POST' || !request.body ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply('invalid');
  if (Deno.env.get('EMAIL_ENABLED') !== 'true') return reply('disabled');
  const bytes = new Uint8Array(8192);
  let offset = 0;
  let input;
  try {
    for await (const part of request.body) {
      if (offset + part.length > bytes.length) return reply('invalid');
      bytes.set(part, offset);
      offset += part.length;
    }
    input = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  } catch {
    return reply('invalid');
  }
  try {
    return reply(await sendContact(input, {
      secret: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
      source: request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'shared',
      rpc: serviceRpc(),
      transport: gmailTransport(nodemailer.createTransport, Deno.env.get('GMAIL_APP_PASSWORD')),
    }));
  } catch {
    return reply('error');
  }
});
