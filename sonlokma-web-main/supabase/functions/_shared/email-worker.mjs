import { recipientFor, renderEmail } from './email-templates.mjs';

export async function processEmail({ rpc, send, settings }) {
  if (!settings.enabled) return 'disabled';
  const job = await rpc('claim_email_event', { only_event: settings.testEventId ?? null });
  if (!job) return 'idle';
  const lease = { event_id: job.id, token: job.lease };
  const finish = async (outcome, message_id = null) => {
    if (!await rpc('finish_email_event', { ...lease, outcome, message_id })) throw new Error('lease_lost');
    return outcome;
  };

  const to = recipientFor(job, settings.adminEmail);
  if (!job.source || !to || !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(to)) {
    return finish('recipient_unavailable');
  }
  if (settings.testRecipient && settings.testRecipient.toLowerCase() !== to.toLowerCase()) {
    return finish('configuration_changed');
  }
  const payload = job.payload ?? { from: settings.from, to, ...renderEmail(job, settings.siteUrl) };
  if (payload.to !== to || payload.from !== settings.from) return finish('configuration_changed');
  if (!await rpc('prepare_email_event', { ...lease, payload })) throw new Error('lease_lost');

  const result = await send(payload, job.key);
  return finish(result.outcome, result.id);
}

export function createResendSender(apiKey, fetcher = fetch) {
  return async (payload, key) => {
    let response;
    try {
      response = await fetcher('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
        },
        body: JSON.stringify({ ...payload, to: [payload.to] }),
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        const result = await response.json();
        return typeof result.id === 'string' && result.id
          ? { outcome: 'accepted', id: result.id } : { outcome: 'temporary' };
      }
      await response.body?.cancel();
      return { outcome: response.status === 429 || response.status === 408 || response.status >= 500
        ? 'temporary' : 'provider_rejected' };
    } catch {
      return { outcome: 'temporary' };
    }
  };
}
