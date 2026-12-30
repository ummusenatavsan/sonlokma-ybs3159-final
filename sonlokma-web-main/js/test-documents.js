// Yalnızca sürümle birlikte sunulan kişisel verisiz örneklerin tam içeriği kabul edilir.
export const samples = {
  "pdf": {
    "size": 600,
    "mime": "application/pdf",
    "sha256": "ea89a3cb0ca877236698b5a934f9079e492c6417dcef2ce7da308cf9787d7925"
  },
  "jpg": {
    "size": 13944,
    "mime": "image/jpeg",
    "sha256": "c791a7e8677a3faae0da45c1010e4dcf57f60cbfebf1690526934bdb4931beda"
  },
  "png": {
    "size": 3836,
    "mime": "image/png",
    "sha256": "0fa23f9ff6b44a314b682dc3db2d9ddb1554e325b5ce8a4191bdbc4e8f1135d8"
  }
};

export async function sampleType(bytes) {
  const entry = Object.entries(samples).find(([, item]) => bytes.length === item.size);
  if (!entry) return null;
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('');
  return hex === entry[1].sha256 ? entry[0] : null;
}

export async function accepts(file) {
  const ext = file.name.split('.').pop().toLowerCase().replace(/^jpeg$/, 'jpg');
  if (!Object.hasOwn(samples, ext) || file.size !== samples[ext].size ||
      (file.type && file.type !== samples[ext].mime)) return false;
  return await sampleType(new Uint8Array(await file.arrayBuffer())) === ext;
}

export async function submit(client, requestId, file) {
  if (!file || !await accepts(file)) throw Error('invalid_sample');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { data, error } = await client.functions.invoke('student-verification-document', {
    body: { operation: 'submit_fixture', requestId, sample: btoa(String.fromCharCode(...bytes)) },
  });
  if (error || data?.id !== requestId) throw Error('student_submission_failed');
}
