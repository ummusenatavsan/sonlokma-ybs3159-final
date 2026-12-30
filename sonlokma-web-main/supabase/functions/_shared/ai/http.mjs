import { analyze, InvalidInput } from './service.mjs';
import { createSelector } from './provider.mjs';

const limit = 128 * 1024;
async function readBody(request) {
  if (!request.body || Number(request.headers.get('content-length')) > limit) throw new InvalidInput();
  const bytes = new Uint8Array(limit);
  let size = 0;
  for await (const chunk of request.body) {
    if (size + chunk.length > limit) throw new InvalidInput();
    bytes.set(chunk, size);
    size += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
  } catch {
    throw new InvalidInput();
  }
}

export function createHandler(env, fetcher = fetch) {
  const select = createSelector(env);
  return async (request) => {
    const origin = request.headers.get('origin');
    const headers = { 'Cache-Control': 'no-store', 'Vary': 'Origin' };
    const reply = (status, data) => Response.json({ version: 1, ...data }, { status, headers });
    if (origin) {
      if (
        origin !== 'https://sonlokma.netlify.app' && !/^http:\/\/(localhost|127\.0\.0\.1):5500$/.test(origin)
      ) {
        return reply(403, { status: 'forbidden' });
      }
      Object.assign(headers, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      });
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { status: 'method_not_allowed' });
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) {
      return reply(415, { status: 'invalid' });
    }
    const authorization = request.headers.get('authorization');
    if (!/^Bearer [\w.-]+$/.test(authorization ?? '')) return reply(401, { status: 'unauthorized' });
    const base = env('SUPABASE_URL'), apikey = env('SUPABASE_ANON_KEY');
    if (!base || !apikey) return reply(503, { status: 'manual' });
    const options = {
      headers: { authorization, apikey, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    };
    try {
      const input = await readBody(request);
      const auth = await fetcher(new URL('/auth/v1/user', base), options);
      if (!auth.ok) {
        return auth.status >= 500 ? reply(503, { status: 'manual' }) : reply(401, { status: 'unauthorized' });
      }
      const user = await auth.json();
      if (!user.id || user.is_anonymous) return reply(403, { status: 'forbidden' });
      const result = await analyze(input, async (args) => {
        const response = await fetcher(new URL('/rest/v1/rpc/ai_context_v1', base), {
          ...options,
          method: 'POST',
          body: JSON.stringify(args),
        });
        if ([401, 403].includes(response.status)) return null;
        if (!response.ok) throw new Error('context_unavailable');
        return response.json();
      }, select);
      return reply(result.status === 'forbidden' ? 403 : 200, result);
    } catch (error) {
      return error instanceof InvalidInput
        ? reply(400, { status: 'invalid' })
        : reply(503, { status: 'manual' });
    }
  };
}
