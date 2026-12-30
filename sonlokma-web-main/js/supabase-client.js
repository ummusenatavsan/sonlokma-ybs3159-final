const sdkUrl = new URL('../assets/vendor/supabase-js/supabase.js', import.meta.url);
let clientPromise;
let recoveryPromise;
let membershipPromise;


export function isLocalDevelopmentOrigin() {
  return ['http:', 'https:'].includes(location.protocol)
    && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
}

function previewFetch(config) {
  let approvedAccessToken = null;
  const reads = new Set(['my_orders_v1', 'my_rewards_v1', 'published_catalog_v1', 'available_packages_v1',
    'catalog_badges_v1', 'package_balance_v1', 'student_package_balance_v1', 'package_rights_v1']);
  const deny = () => new Response(JSON.stringify({ message: 'Bu işlem test önizlemesinde kapalı.' }), {
    status: 403, headers: { 'Content-Type': 'application/json' },
  });
  return async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    if (url.origin !== config.url || !isLocalDevelopmentOrigin()) return deny();
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const path = url.pathname;
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) :
      input instanceof Request && method==='POST' ? await input.clone().json().catch(()=>({})) : {};
    if (path === '/auth/v1/token') {
      const grant = url.searchParams.get('grant_type');
      if (grant !== 'refresh_token' &&
        !(grant === 'password' && config.testStudents.some(row => row.email === String(body.email).toLowerCase()))) return deny();
      const result = await fetch(input, init);
      if (!result.ok) return result;
      const session = await result.clone().json();
      if (!config.testStudents.some(row => row.id === session.user?.id)) return deny();
      approvedAccessToken = session.access_token ?? null;
      return result;
    }
    if (path === '/auth/v1/user' && method === 'GET') {
      const result = await fetch(input, init);
      if (!result.ok) return result;
      const user = await result.clone().json();
      if (!config.testStudents.some(row => row.id === user.id)) return deny();
      approvedAccessToken = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
        .get('authorization')?.replace(/^Bearer /, '') ?? null;
      return result;
    }
    if (path === '/auth/v1/logout' && method === 'POST' && url.searchParams.get('scope') === 'local') return fetch(input, init);
    if ((method === 'GET' || method === 'HEAD') && path.startsWith('/rest/v1/') && !path.startsWith('/rest/v1/rpc/'))
      return fetch(input, init);
    const rpc = path.split('/').at(-1);
    const authorizedWrite = approvedAccessToken && new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
      .get('authorization') === `Bearer ${approvedAccessToken}`;
    if (config.confirmedPickupTestEnabled === true && authorizedWrite && method === 'POST' &&
      ['/rest/v1/rpc/sonlokma_sunum_reserve_test_v1', '/rest/v1/rpc/sonlokma_sunum_gift_test_v1',
        '/rest/v1/rpc/sonlokma_sunum_claim_test_v1'].includes(path))
      return fetch(input, init);
    if (rpc === 'student_donation_v1' && path === '/rest/v1/rpc/student_donation_v1' && method === 'POST'
      && config.testDonationId && body.selection === config.testDonationId
      && Number.isFinite(Date.parse(body.pickup))
      && authorizedWrite) return fetch(input, init);
    if (path.startsWith('/rest/v1/rpc/') &&
      (reads.has(rpc) || rpc === 'student_donation_v1' && body.selection === null ||
        rpc === 'sonlokma_prototype_order_feedback' && body.p_action === 'status')) return fetch(input, init);
    return deny();
  };
}

// Kimlik her yüklemede Auth üzerinden, rol RLS korumalı profilden doğrulanır.
export async function currentMember(isCurrent = () => true) {
  const client = await getMembershipClient();
  const session = await client.auth.getSession();
  if (!session.data?.session) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || !isCurrent()) return null;
  const profile = await client.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  if (profile.error || !profile.data) return null;
  const page = new Map([['student', 'hesabim.html'], ['business', 'index.html?panel=isletme']]).get(profile.data.role);
  return page ? { id: data.user.id, role: profile.data.role, page } : null;
}

export async function observeMember(render) {
  const client = await getMembershipClient();
  let version = 0;
  async function refresh() {
    const revision = ++version;
    const member = await currentMember(() => revision === version).catch(() => null);
    if (revision === version) render(member);
  }
  client.auth.onAuthStateChange((event, session) => {
    if (!session) { ++version; render(null); }
    else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') setTimeout(refresh, 0);
  });
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  return refresh();
}

function loadSupabaseSdk() {
  if (typeof globalThis.supabase?.createClient === 'function') {
    return Promise.resolve(globalThis.supabase);
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = sdkUrl.href;
    script.addEventListener('load', () => {
      if (typeof globalThis.supabase?.createClient === 'function') {
        resolve(globalThis.supabase);
      } else {
        script.remove();
        reject(new Error('Supabase SDK başlatılamadı.'));
      }
    }, { once: true });
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error('Supabase SDK yüklenemedi.'));
    }, { once: true });
    document.head.append(script);
  });
}

async function createSonLokmaClient(auth = {}) {
  const { supabaseConfig } = await import('./config.js');
  const { projectRef, url, publishableKey } = supabaseConfig;

  if (!/^[a-z]{20}$/.test(projectRef)
      || url !== `https://${projectRef}.supabase.co`
      || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new Error('Supabase tarayıcı yapılandırması geçersiz.');
  }

  const sdk = await loadSupabaseSdk();
  if (supabaseConfig.publicCatalogOnly) {
    const catalogReads = new Set(['published_catalog_v1', 'available_packages_v1', 'catalog_badges_v1']
      .map(name => '/rest/v1/rpc/' + name));
    return sdk.createClient(url, publishableKey, {
      auth: { persistSession:false, autoRefreshToken:false, detectSessionInUrl:false },
      global: { fetch(input, init) {
        const target = new URL(input instanceof Request ? input.url : input);
        if (target.origin === url && catalogReads.has(target.pathname)) return fetch(input,init);
        return new Response(JSON.stringify({ message:'Bu işlem sunum kataloğunda kapalı.' }),
          { status:403,headers:{ 'Content-Type':'application/json' } });
      } },
    });
  }
  return sdk.createClient(url, publishableKey, {
    ...(Array.isArray(supabaseConfig.testStudents) ? { global: { fetch: previewFetch(supabaseConfig) } } : {}),
    auth: {
      flowType: 'pkce',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      ...auth,
      ...(Array.isArray(supabaseConfig.testStudents) && auth.persistSession ? { storageKey: 'sonlokma-test-preview' } : {}),
    },
  });
}

export function getSupabaseClient() {
  clientPromise ??= createSonLokmaClient().catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

export function getMembershipClient() {
  membershipPromise ??= createSonLokmaClient({
    storageKey: 'sonlokma-membership',
    storage: sessionStorage,
    autoRefreshToken: true,
    persistSession: true,
  }).catch((error) => {
    membershipPromise = undefined;
    throw error;
  });
  return membershipPromise;
}

export function getPasswordRecoveryClient() {
  recoveryPromise ??= createPasswordRecoveryClient().catch((error) => {
    recoveryPromise = undefined;
    throw error;
  });
  return recoveryPromise;
}

async function createPasswordRecoveryClient() {
  const storageKey = 'sonlokma-password-recovery';
  const session = new Map();
  // Only the PKCE verifier can cross tabs. Auth sessions stay in memory.
  const isVerifier = (key) => key.startsWith(storageKey + '-') && key.endsWith('-code-verifier');
  const storage = {
    getItem(key) {
      if (!isVerifier(key)) return session.get(key) ?? null;
      const record = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (record?.expires > Date.now()) return record.value;
      if (record) localStorage.removeItem(key);
      return null;
    },
    setItem(key, value) {
      if (isVerifier(key)) {
        localStorage.setItem(key, JSON.stringify({ value, expires: Date.now() + 60 * 60 * 1000 }));
      } else {
        session.set(key, value);
      }
    },
    removeItem(key) {
      if (isVerifier(key)) localStorage.removeItem(key);
      else session.delete(key);
    },
  };
  const client = await createSonLokmaClient({ storageKey, storage, persistSession: true });
  return {
    auth: client.auth,
    async closeSession() {
      try {
        await client.auth.signOut({ scope: 'local' });
      } finally {
        session.clear();
      }
    },
  };
}
