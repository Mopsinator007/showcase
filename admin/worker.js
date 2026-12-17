// Scar Coaching: request list.
//  POST /api/submit            public, from the website's forms (inquiries and discount claims)
//  GET  /                      the password-protected list page (admin.html)
//  POST /api/login             password in, session token out
//  GET/PATCH/DELETE /api/...   list, update and delete requests, view order screenshots (token needed)
// Storage: one KV namespace (binding REQUESTS). The password is the Worker secret ADMIN_PASSWORD.
import PAGE from './admin.html';

const enc = new TextEncoder();
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0 };

const MAX_FILE = 10 * 1024 * 1024;
const STATUSES = ['new', 'contacted', 'done'];
const FILE_OK = /^(image\/(png|jpe?g|webp|gif|heic|heif)|application\/pdf)$/;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---- sessions: a signed token that lasts 12 hours and dies when the password changes ----
const hmacKey = async env => crypto.subtle.importKey('raw', await sha('scar-session:' + env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
async function mint(env) {
  const p = b64u(enc.encode(JSON.stringify({ exp: Date.now() + 12 * 3600e3 })));
  return p + '.' + b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(p)));
}
async function authed(req, env) {
  const [p, s] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
  if (!p || !s) return false;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(s), enc.encode(p));
    return ok && JSON.parse(new TextDecoder().decode(unb64u(p))).exp > Date.now();
  } catch { return false }
}

// ---- small rate limiter in KV (counts per hashed IP; the IP itself is never stored) ----
const who = async req => b64u(await sha('ip:' + (req.headers.get('CF-Connecting-IP') || 'local'))).slice(0, 16);
async function hit(env, key, ttl) {
  const n = +(await env.REQUESTS.get(key) || 0) + 1;
  await env.REQUESTS.put(key, String(n), { expirationTtl: Math.max(60, ttl) });
  return n;
}

const ttlOpts = (env, createdAt) => {
  const days = +env.RETENTION_DAYS || 0;
  return days > 0 ? { expirationTtl: Math.max(60, Math.round((createdAt + days * 864e5 - Date.now()) / 1000)) } : {};
};

function cors(req, env) {
  const o = req.headers.get('origin');
  const ok = o && (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(o);
  return ok ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'vary': 'origin' } : { vary: 'origin' };
}

// ---- public: store a request from the website ----
async function submit(req, env) {
  const h = cors(req, env);
  if (+req.headers.get('content-length') > MAX_FILE + 200 * 1024) return json({ ok: false, message: 'Too large' }, 413, h);
  if (await hit(env, 'rl:sub:' + await who(req) + ':' + Math.floor(Date.now() / 36e5), 3600) > 12) return json({ ok: false, message: 'Too many requests' }, 429, h);
  let f;
  try { f = await req.formData() } catch { return json({ ok: false, message: 'Bad form' }, 400, h) }
  const s = (k, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
  if (s('website')) return json({ ok: true }, 200, h); // hidden field only bots fill in
  if (s('Privacy consent') !== 'yes') return json({ ok: false, message: 'Consent is missing' }, 400, h);

  const type = /claim/i.test(s('Type')) ? 'claim' : 'inquiry';
  const email = s('email', 160), contact = s('Contact', 160), handleField = s('Instagram/Discord', 120);
  const rec = {
    type, createdAt: Date.now(), status: 'new', note: '',
    name: s('Name', 120), email,
    handle: handleField || (contact && !MAIL.test(contact) ? contact : ''),
    contact,
    goal: s('Main goal', 60),
    student: s('Student') === 'yes',
    usedCode: s('Used code SCAR at Yunak') === 'yes' || type === 'claim',
    shop: s('Shop', 60), code: s('Code', 60), discount: s('Discount', 60),
    order: s('Order number', 60).replace(/^#+\s*/, ''),
    message: s('Message', 5000),
    file: null,
  };
  if (email && !MAIL.test(email)) return json({ ok: false, message: 'Email looks wrong' }, 400, h);
  if (type === 'inquiry' && (!rec.name || !email || !rec.message)) return json({ ok: false, message: 'Name, email and message are required' }, 400, h);
  if (type === 'claim' && (!rec.order || !contact)) return json({ ok: false, message: 'Order number and contact are required' }, 400, h);

  const id = String(99999999999999 - rec.createdAt).padStart(14, '0') + b64u(crypto.getRandomValues(new Uint8Array(4)));
  rec.id = id;
  const file = f.get('attachment');
  if (file && typeof file === 'object' && file.size) {
    if (file.size > MAX_FILE || !FILE_OK.test(file.type)) return json({ ok: false, message: 'Attach an image or PDF up to 10 MB' }, 400, h);
    rec.file = { type: file.type, name: String(file.name || 'file').slice(0, 80), size: file.size };
    await env.REQUESTS.put('img:' + id, await file.arrayBuffer(), { metadata: rec.file, ...ttlOpts(env, rec.createdAt) });
  }
  await env.REQUESTS.put('req:' + id, JSON.stringify(rec), ttlOpts(env, rec.createdAt));
  return json({ ok: true }, 200, h);
}

// ---- admin ----
async function listAll(env) {
  const out = []; let cursor;
  do {
    const r = await env.REQUESTS.list({ prefix: 'req:', cursor, limit: 1000 });
    (await Promise.all(r.keys.map(k => env.REQUESTS.get(k.name, 'json')))).forEach(v => v && out.push(v));
    cursor = r.list_complete ? undefined : r.cursor;
  } while (cursor && out.length < 1000); // 1000 newest-first is plenty; one Worker call can make 1000 KV reads
  return out;
}

async function admin(req, env, url) {
  if (!env.ADMIN_PASSWORD) return json({ error: 'ADMIN_PASSWORD is not set' }, 503);
  if (url.pathname === '/api/login' && req.method === 'POST') {
    const ip = await who(req), k = 'rl:login:' + ip;
    if (+(await env.REQUESTS.get(k) || 0) >= 8) return json({ error: 'Too many tries. Wait 15 minutes.' }, 429);
    let pw = ''; try { pw = String((await req.json()).password ?? '') } catch {}
    if (!same(await sha(pw), await sha(env.ADMIN_PASSWORD))) { await hit(env, k, 900); return json({ error: 'Wrong password' }, 401) }
    await env.REQUESTS.delete(k);
    return json({ token: await mint(env) });
  }
  if (!await authed(req, env)) return json({ error: 'Not signed in' }, 401);

  if (url.pathname === '/api/requests' && req.method === 'GET') return json({ items: await listAll(env) });
  const m = url.pathname.match(/^\/api\/(requests|file)\/([\w-]+)$/);
  if (!m) return json({ error: 'Not found' }, 404);
  const id = m[2];

  if (m[1] === 'file' && req.method === 'GET') {
    const { value, metadata } = await env.REQUESTS.getWithMetadata('img:' + id, 'arrayBuffer');
    if (!value) return json({ error: 'No file' }, 404);
    return new Response(value, { headers: { 'content-type': metadata.type, 'content-disposition': 'inline', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, no-store' } });
  }
  if (m[1] === 'requests' && req.method === 'PATCH') {
    const rec = await env.REQUESTS.get('req:' + id, 'json');
    if (!rec) return json({ error: 'Not found' }, 404);
    let b = {}; try { b = await req.json() } catch {}
    if (b.status !== undefined) { if (!STATUSES.includes(b.status)) return json({ error: 'Bad status' }, 400); rec.status = b.status }
    if (b.note !== undefined) rec.note = String(b.note).slice(0, 2000);
    await env.REQUESTS.put('req:' + id, JSON.stringify(rec), ttlOpts(env, rec.createdAt));
    return json({ ok: true });
  }
  if (m[1] === 'requests' && req.method === 'DELETE') {
    await Promise.all([env.REQUESTS.delete('req:' + id), env.REQUESTS.delete('img:' + id)]);
    return json({ ok: true });
  }
  return json({ error: 'Not found' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/submit') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors(req, env), 'access-control-max-age': '86400' } });
      if (req.method === 'POST') return submit(req, env);
      return json({ error: 'Not found' }, 404);
    }
    if (url.pathname.startsWith('/api/')) return admin(req, env, url);
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    if (url.pathname === '/' && req.method === 'GET') {
      const nonce = b64u(crypto.getRandomValues(new Uint8Array(16)));
      return new Response(PAGE.replaceAll('__NONCE__', nonce), { headers: {
        'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff',
        'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      } });
    }
    return new Response('Not found', { status: 404 });
  },
};
