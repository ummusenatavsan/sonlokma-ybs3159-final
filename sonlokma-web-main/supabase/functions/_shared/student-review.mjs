import { maxPdfSize, pdfEnvelope } from '../../../js/student-pdf.js';
import { samples, sampleType } from '../../../js/test-documents.js';

const uuidPattern = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const uuid = new RegExp('^' + uuidPattern + '$');
const pathPattern = new RegExp('^' + uuidPattern + '/' + uuidPattern + '\\.(pdf|jpg|png)$');
const bucket = 'student-verification-documents';

async function readRequest(request, pdf) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(pdf ? maxPdfSize : 20000);
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return pdf ? bytes.subarray(0, offset) : JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
      if (offset + value.length > bytes.length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, offset);
      offset += value.length;
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function syntheticPdf() {
  const content = 'BT /F1 22 Tf 58 700 Td (SonLokma - sentetik belge) Tj ET';
  const entries = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (const [index, entry] of entries.entries()) {
    offsets.push(pdf.length);
    pdf += (index + 1) + ' 0 obj\n' + entry + '\nendobj\n';
  }
  const xref = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  for (const offset of offsets) pdf += String(offset).padStart(10, '0') + ' 00000 n \n';
  return new TextEncoder().encode(pdf + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
}

export function studentReviewHandler(settings, fetcher = fetch) {
  const api = (path, options = {}) => fetcher(new URL(path, settings.url), {
    ...options,
    signal: AbortSignal.timeout(10_000),
  });
  const serviceHeaders = { apikey: settings.serviceKey, Authorization: 'Bearer ' + settings.serviceKey };
  const readFixture = async (objectName) => {
    const ext = objectName.split('.').pop();
    const expected = new Uint8Array(samples[ext].size);
    const response = await api('/storage/v1/object/authenticated/' + bucket + '/' + objectName,
      { headers: serviceHeaders });
    if (!response.ok) return false;
    // Sabit örneğin boyutundan büyük belgeyi belleğe veya tarayıcıya aktarma.
    const reader = response.body?.getReader();
    if (!reader) return false;
    let offset = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) return offset === expected.length && await sampleType(expected) === ext ? expected : null;
        if (offset + value.length > expected.length) {
          await reader.cancel();
          return false;
        }
        expected.set(value, offset);
        offset += value.length;
      }
    } finally {
      reader.releaseLock();
    }
  };
  const rpc = (name, data, headers) => api('/rest/v1/rpc/' + name, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });

  return async (request) => {
    const origin = request.headers.get('origin');
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (origin && !settings.origins.includes(origin)) return new Response(null, { status: 403, headers });
    if (origin) Object.assign(headers, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-request-id',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    });
    const empty = (status) => new Response(null, { status, headers });
    if (request.method === 'OPTIONS') return empty(204);
    if (request.method !== 'POST') return empty(405);
    if (!settings.url || !settings.serviceKey || !settings.publicKey) return empty(503);
    const bearer = request.headers.get('authorization');
    if (!bearer?.startsWith('Bearer ')) return empty(401);
    const pdf = settings.presentation && settings.studentPdfEnabled &&
      request.headers.get('content-type') === 'application/pdf';
    if (!pdf && !request.headers.get('content-type')?.startsWith('application/json')) return empty(415);

    try {
      const input = pdf ? { operation: 'upload', requestId: request.headers.get('x-request-id') }
        : await readRequest(request, false);
      if (!uuid.test(input?.requestId) || (!pdf && !['submit_fixture', 'preview'].includes(input?.operation))
          || Object.keys(input).some(k => !['operation','requestId','sample'].includes(k))) return empty(400);
      if (input.operation === 'submit_fixture' && !settings.syntheticEnabled) return empty(503);
      const member = { apikey: settings.publicKey, Authorization: bearer };
      const userResponse = await api('/auth/v1/user', { headers: member });
      if (!userResponse.ok) return empty(401);
      const user = await userResponse.json();

      if (input.operation === 'preview') {
        const locator = await rpc('admin_student_review_document', { request_uuid: input.requestId }, member);
        if (!locator.ok) return empty(locator.status === 403 ? 403 : 502);
        const path = await locator.json();
        if (typeof path !== 'string' || !pathPattern.test(path)) return empty(404);
        const expected = await readFixture(path);
        if (!expected) return empty(404);
        return new Response(expected, { headers: { ...headers, 'Content-Type': 'application/octet-stream' } });
      }

      if (!uuid.test(user.id) || !user.email_confirmed_at || user.is_anonymous
          || (!settings.presentation && user.id !== settings.syntheticAccountId)) return empty(403);
      if (pdf) {
        const student = await api('/rest/v1/student_profiles?select=profile_id,verification_status&profile_id=eq.' + user.id,
          { headers: member });
        if (!student.ok) return empty(403);
        const [profile] = await student.json();
        if (profile?.profile_id !== user.id) return empty(403);
        const payload = { student_uuid: user.id, request_uuid: input.requestId, file_ext: 'pdf' };
        const enqueue = () => rpc('queue_student_pdf', payload, serviceHeaders);
        if (profile.verification_status === 'pending') {
          const retry = await enqueue();
          return retry.ok ? Response.json({ id: await retry.json() }, { headers }) : empty(409);
        }
        if (!['not_submitted', 'rejected', 'resubmit_required'].includes(profile.verification_status)) return empty(409);
        const bytes = await readRequest(request, true);
        if (!bytes) return empty(413);
        if (!pdfEnvelope(bytes)) return empty(415);
        const path = user.id + '/' + input.requestId + '.pdf';
        const stored = await api('/storage/v1/object/' + bucket + '/' + path, {
          method: 'POST', headers: { ...serviceHeaders, 'Content-Type': 'application/pdf', 'x-upsert': 'false' },
          body: bytes,
        });
        if (!stored.ok) return empty(409);
        const queued = await enqueue();
        if (!queued.ok) {
          // Only remove this request's new object after a definitive database rejection.
          if ([400, 403, 409].includes(queued.status)) {
            await api('/storage/v1/object/' + bucket, { method: 'DELETE',
              headers: { ...serviceHeaders, 'Content-Type': 'application/json' },
              body: JSON.stringify({ prefixes: [path] }) });
          }
          return empty(409);
        }
        return Response.json({ id: await queued.json() }, { headers });
      }
      let expected;
      try {
        expected = input.sample === undefined && !settings.presentation
          ? syntheticPdf() : Uint8Array.from(atob(input.sample), c => c.charCodeAt(0));
      } catch { return empty(400); }
      const ext = await sampleType(expected);
      if (!ext || (!settings.presentation && ext !== 'pdf')) return empty(415);
      const student = await api('/rest/v1/student_profiles?select=profile_id,verification_status&profile_id=eq.' + user.id,
        { headers: member });
      if (!student.ok) return empty(403);
      const [profile] = await student.json();
      if (profile?.profile_id !== user.id) return empty(403);
      const payload = { student_uuid: user.id, request_uuid: input.requestId };
      if (settings.presentation) payload.file_ext = ext;
      if (profile.verification_status === 'pending') {
        const existing = await rpc('submit_scanned_student_verification', payload, serviceHeaders);
        if (existing.ok) return Response.json({ id: await existing.json() }, { headers });
        return empty(409);
      }
      if (!['not_submitted', 'rejected', 'resubmit_required'].includes(profile.verification_status)) return empty(409);

      const path = user.id + '/' + input.requestId + '.' + ext;
      const stored = await api('/storage/v1/object/' + bucket + '/' + path, {
        method: 'POST', headers: { ...serviceHeaders, 'Content-Type': samples[ext].mime, 'x-upsert': 'false' },
        body: expected,
      });
      if (!stored.ok && (!([400, 409].includes(stored.status)) || !await readFixture(path))) return empty(502);
      const created = await rpc('submit_scanned_student_verification', payload, serviceHeaders);
      if (!created.ok) return empty(created.status === 400 || created.status === 409 ? 409 : 502);
      return Response.json({ id: await created.json() }, { headers });
    } catch {
      return empty(502);
    }
  };
}
