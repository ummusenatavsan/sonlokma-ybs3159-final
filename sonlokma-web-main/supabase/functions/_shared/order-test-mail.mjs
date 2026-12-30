import { gmailPayload } from './gmail.mjs';
import shops from '../../../data/isletmeler.json' with { type: 'json' };

// Yalnızca özel test görünümünden okunur. SMTP'ye veya canlı kuyruğa bağlanmaz.
export function orderTestMail(row) {
  if (!row?.is_demo || typeof row.pickupCode !== 'string') throw Error('invalid_test_order');
  const email = 'student@example.invalid';
  const business = shops.find(b => b.id === row.businessId);
  return gmailPayload({
    key: row.id, event: 'order_confirmation', recipientOwnershipVerified: true, email, business,
    order: {
      ...row, recipientEmail: email, type: 'paket-ayirt', status: 'simulation',
      pickupAt: new Date(row.pickupAt).toISOString(),
      pickup: { source: 'server', code: row.pickupCode },
    },
  });
}
