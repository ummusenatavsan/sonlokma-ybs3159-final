import nodemailer from 'npm:nodemailer@10.6.7';
import { donationAction } from '../_shared/donation.mjs';
import { serviceRpc } from '../_shared/email-runtime.mjs';
import { gmailTransport } from '../_shared/gmail.mjs';

Deno.serve(async (request) => {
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
  if (
    request.method !== 'POST' || Deno.env.get('DONATION_TEST_ENABLED') !== 'true' ||
    Deno.env.get('EMAIL_ENABLED') !== 'true'
  ) {
    return reply('disabled');
  }
  try {
    if (!request.body) return reply('invalid');
    const body = new Uint8Array(4096);
    let offset = 0;
    for await (const chunk of request.body) {
      if (offset + chunk.length > body.length) return reply('invalid');
      body.set(chunk, offset);
      offset += chunk.length;
    }
    const data = await donationAction(JSON.parse(new TextDecoder().decode(body.subarray(0, offset))), {
      secret: Deno.env.get('DONATION_HMAC_SECRET'),
      volunteerEmail: Deno.env.get('SUPABASE_URL') === 'https://noadlfacwtrboclbwtil.supabase.co',
      recipient: Deno.env.get('DONATION_TEST_RECIPIENT')?.trim().toLowerCase(),
      source: request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'shared',
      rpc: serviceRpc(),
      transport: gmailTransport(nodemailer.createTransport, Deno.env.get('GMAIL_APP_PASSWORD')),
    });
    return Response.json(data, { headers });
  } catch {
    return reply('error');
  }
});
