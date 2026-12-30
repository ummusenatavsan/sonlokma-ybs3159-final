const encoder = new TextEncoder();

export async function verifyResendWebhook(headers, body, secret, currentTime = Date.now()) {
  const eventId = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signatureHeader = headers.get('svix-signature');
  if (!eventId || !timestamp || !/^\d+$/.test(timestamp) || !signatureHeader
      || !secret?.startsWith('whsec_') || Math.abs(currentTime / 1000 - Number(timestamp)) > 300) return false;
  try {
    const key = await crypto.subtle.importKey('raw',
      Uint8Array.from(atob(secret.slice(6)), (byte) => byte.charCodeAt(0)),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    const message = encoder.encode(eventId + '.' + timestamp + '.' + body);
    for (const candidate of signatureHeader.split(' ')) {
      const [version, signature] = candidate.split(',');
      if (version !== 'v1' || !signature || !/^[A-Za-z0-9+/]+={0,2}$/.test(signature)) continue;
      const bytes = Uint8Array.from(atob(signature), (byte) => byte.charCodeAt(0));
      if (await crypto.subtle.verify('HMAC', key, bytes, message)) return true;
    }
  } catch {
    return false;
  }
  return false;
}
