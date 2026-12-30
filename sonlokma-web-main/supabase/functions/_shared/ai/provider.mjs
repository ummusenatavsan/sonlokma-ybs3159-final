// Adaptör sözleşmesi: generate({task, signals, schema}, AbortSignal) -> JSON metni.
// Yalnızca sunucuda kayıtlı ve koşulları incelenmiş adaptörler çalışabilir.
const approved = new Map();
const packages = ['firin', 'ogun', 'tatli'];
const vocabulary = new Map([
  ['package-generation', packages],
  ['package-recommendation', packages],
  ['review-analysis', ['taste', 'value', 'pickup', 'packaging', 'service', 'hygiene']],
  ['support-analysis', ['password', 'verification', 'pickup', 'badge']],
]);

export function createSelector(env, adapters = approved, timeoutMs = 4000) {
  const name = env('AI_PROVIDER');
  if (env('AI_ENABLED') !== 'true' || !adapters.has(name)) return null;
  const apiKey = env('AI_API_KEY');
  if (!apiKey) return null;
  return async (task, signals) => {
    const allowed = vocabulary.get(task);
    if (
      !allowed || !Array.isArray(signals) || !signals.length || signals.length > 100 ||
      !signals.every((v) => allowed.includes(v))
    ) return null;
    const schema = {
      type: 'object',
      additionalProperties: false,
      required: ['index'],
      properties: { index: { type: 'integer', minimum: 0, maximum: signals.length - 1 } },
    };
    const controller = new AbortController();
    let timer;
    try {
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('timeout'));
        }, timeoutMs);
      });
      const generate = adapters.get(name)({ apiKey });
      const raw = await Promise.race([
        generate({ task, signals: [...signals], schema }, controller.signal),
        deadline,
      ]);
      if (typeof raw !== 'string' || raw.length > 256) return null;
      const parsed = JSON.parse(raw);
      return parsed && Object.keys(parsed).length === 1 && Number.isInteger(parsed.index) &&
          parsed.index >= 0 && parsed.index < signals.length
        ? parsed.index
        : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}
