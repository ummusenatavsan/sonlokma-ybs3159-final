export const maxPdfSize = 5_000_000;

export function pdfEnvelope(bytes) {
  const decoder = new TextDecoder();
  return bytes.length <= maxPdfSize && /^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(decoder.decode(bytes.subarray(0, 12)))
    && /startxref\s+\d+\s+%%EOF\s*$/.test(decoder.decode(bytes.slice(-1024)));
}

export async function accepts(file) {
  return /\.pdf$/i.test(file.name) && (!file.type || file.type === 'application/pdf')
    && file.size <= maxPdfSize && pdfEnvelope(new Uint8Array(await file.arrayBuffer()));
}

export async function submit(client, requestId, file) {
  if (!file || !await accepts(file)) throw Error('invalid_pdf');
  const { data, error } = await client.functions.invoke('student-verification-document', {
    headers: { 'Content-Type': 'application/pdf', 'x-request-id': requestId },
    body: file,
  });
  if (error || data?.id !== requestId) throw Error('student_submission_failed');
}
