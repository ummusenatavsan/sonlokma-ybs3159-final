import products from '../../../data/urunler.json' with { type: 'json' };
import shops from '../../../data/isletmeler.json' with { type: 'json' };
import { gmailPayload } from './gmail.mjs';

function generateCode() {
  const value = new Uint32Array(1);
  do {
    crypto.getRandomValues(value);
  } while (value[0] >= 4294000000);
  return String(value[0] % 1000000).padStart(6, '0');
}
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const invalid = { status: 'invalid' };
const encoder = new TextEncoder();

export async function donationAction(input, { secret, recipient, volunteerEmail = false, rpc, source, transport }) {
  if (!secret || secret.length < 32 || (!recipient && !volunteerEmail) || !source || !transport) return { status: 'disabled' };
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  async function mac(...parts) {
    const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode(JSON.stringify(parts)));
    return Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('');
  }
  const call = (op, args) => rpc('donation_test_v1', { op, args });
  const { action, id, token, code } = input ?? {};
  const send = async (job) => {
    if (recipient && job.email !== recipient) throw Error('recipient');
    const response = await transport.sendMail(gmailPayload(job));
    if (response.accepted?.length !== 1 || response.accepted[0] !== job.email) throw Error('delivery');
  };
  if (action === 'verify') {
    if (!uuid.test(id) || typeof code !== 'string' || !/^\d{6}$/.test(code)) return { status: 'wrong' };
    const grant = crypto.randomUUID();
    const result = await call(action, {
      id,
      mac: await mac('otp', id, code),
      grant: await mac('grant', id, grant),
      source: await mac('source', source),
    });
    return result.status === 'verified' ? { status: 'verified', token: grant } : result;
  }
  const { productId, quantity } = input?.cart ?? {};
  let product = products.find((p) => p.id === productId);
  if (!product && volunteerEmail && typeof productId === 'string' && /^P[0-9]{7,12}$/.test(productId)) {
    product = await rpc('donation_product_v1', { sku: productId });
    if (product?.id !== productId) return { status: 'unavailable' };
  }
  const business = shops.find((b) => b.id === product?.isletmeId);
  if (
    !business || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 2147483647
  ) return invalid;
  const cart = {
    productId,
    quantity,
    businessId: business.id,
    price: Math.round(product.fiyat * 100),
  };
  if (!Number.isSafeInteger(cart.price * quantity)) return invalid;
  if (action === 'send') {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (recipient && email !== recipient) return { status: 'restricted' };
    if (email.length > 254 || !/^(?=[^@]{1,64}@)[a-z0-9_%+\-]+(?:\.[a-z0-9_%+\-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)) {
      return { status: 'invalid' };
    }
    const sid = crypto.randomUUID(), otp = generateCode();
    const result = await call('send', {
      email,
      id: sid,
      cart,
      mac: await mac('otp', sid, otp),
      address: await mac('address', email),
      source: await mac('source', source),
    });
    if (result.status !== 'sent') return result;
    try {
      await send({ event: 'donor_verification', email, key: sid, code: otp });
    } catch {
      return { status: 'mail_failed' };
    }
    return { status: 'sent', id: sid };
  }
  if (!['check', 'complete'].includes(action) || !uuid.test(id) || !uuid.test(token)) return invalid;
  const result = await call(action, { id, cart, grant: await mac('grant', id, token) });
  if (result.status !== 'completed') return { status: result.status };
  const receipt = {
    status: 'completed',
    id: result.id,
    number: result.number,
    totalKurus: result.totalKurus,
    mailStatus: result.mailStatus,
  };
  if (result.recipient) {
    try {
      await send({
        event: 'order_confirmation',
        key: result.id,
        email: result.recipient,
        recipientOwnershipVerified: true,
        business: { ...business, urunIdleri: [product.id] },
        order: {
          ...cart,
          id: result.id,
          name: 'Gönüllü',
          status: 'simulation',
          type: 'askida-paket',
          number: result.number,
          recipientEmail: result.recipient,
          packageName: product.ad,
          totalKurus: result.totalKurus,
        },
      });
      receipt.mailStatus = 'sent';
    } catch {
      receipt.mailStatus = 'failed';
    }
    await call('mail', { id: result.id, status: receipt.mailStatus });
  }
  return receipt;
}
