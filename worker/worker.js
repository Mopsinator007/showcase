// Request list API (a Cloudflare Worker with one KV namespace, binding REQUESTS).
//  POST /api/submit             public, from the website's forms (inquiries and discount claims)
//  POST /api/login              password in, session token out
//  GET/PATCH/DELETE /api/...    list, read, update and delete requests, view order screenshots (token needed)
// The admin page itself is a static page on the website (admin/). The password is the Worker secret ADMIN_PASSWORD.
const enc = new TextEncoder();
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0 };

const MAX_FILE = 10 * 1024 * 1024;
const MAX_LIST = 1000;          // newest requests shown in the list
const MAX_PER_DAY = 300;        // all submissions per day together, so a flood cannot fill the store
const STATUSES = ['new', 'contacted', 'done'];
const FILE_OK = /^(image\/(png|jpe?g|webp|gif|heic|heif)|application\/pdf)$/;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---- sessions: a signed token that lasts 12 hours and dies when the password changes ----
const hmacKey = async env => crypto.subtle.importKey('raw', await sha('site-session:' + env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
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

// ---- small counters in KV (the visitor's address is hashed, never stored) ----
// shortcut: read-then-write is not atomic, so a burst of parallel requests can slip past a limit; the daily cap still bounds it.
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

// The list is built from KV metadata (no read per request). KV allows 1024 bytes of metadata, so it stays short.
const cut = (s, n) => String(s || '').slice(0, n);
function summary(r) {
  const s = { id: r.id, type: r.type, createdAt: r.createdAt, status: r.status, name: cut(r.name, 50), email: cut(r.email, 70), handle: cut(r.handle, 50), goal: cut(r.goal, 30), order: cut(r.order, 20), student: !!r.student, usedCode: !!r.usedCode, file: !!r.file, note: !!r.note, msg: cut(r.message, 120) };
  const size = () => enc.encode(JSON.stringify(s)).length;
  while (size() > 1000 && s.msg) s.msg = s.msg.slice(0, s.msg.length >> 1);
  if (size() > 1000) { s.name = cut(s.name, 20); s.email = cut(s.email, 30); s.handle = cut(s.handle, 20) }
  return s;
}
const saveRec = (env, rec) => env.REQUESTS.put('req:' + rec.id, JSON.stringify(rec), { metadata: summary(rec), ...ttlOpts(env, rec.createdAt) });

function cors(req, env) {
  const o = req.headers.get('origin');
  const ok = o && (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(o);
  return ok ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'vary': 'origin' } : { vary: 'origin' };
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
    usedCode: s('Used code') === 'yes' || type === 'claim',
    shop: s('Shop', 60), code: s('Code', 60), discount: s('Discount', 60),
    order: s('Order number', 60).replace(/^#+\s*/, ''),
    message: s('Message', 5000),
    file: null,
  };
  if (email && !MAIL.test(email)) return json({ ok: false, message: 'Email looks wrong' }, 400, h);
  if (type === 'inquiry' && (!rec.name || !email || !rec.message)) return json({ ok: false, message: 'Name, email and message are required' }, 400, h);
  if (type === 'claim' && (!rec.order || !contact)) return json({ ok: false, message: 'Order number and contact are required' }, 400, h);
  // checked after the form is valid, so rejected junk does not use up the day's allowance
  if (await hit(env, 'rl:day:' + new Date().toISOString().slice(0, 10), 86400) > MAX_PER_DAY) return json({ ok: false, message: 'Too many requests today' }, 429, h);

  rec.id = String(99999999999999 - rec.createdAt).padStart(14, '0') + b64u(crypto.getRandomValues(new Uint8Array(4)));
  const file = f.get('attachment');
  if (file && typeof file === 'object' && file.size) {
    if (file.size > MAX_FILE || !FILE_OK.test(file.type)) return json({ ok: false, message: 'Attach an image or PDF up to 10 MB' }, 400, h);
    rec.file = { type: file.type, name: String(file.name || 'file').slice(0, 80), size: file.size };
    await env.REQUESTS.put('img:' + rec.id, await file.arrayBuffer(), { metadata: rec.file, ...ttlOpts(env, rec.createdAt) });
  }
  await saveRec(env, rec);
  return json({ ok: true }, 200, h);
}

// ---- admin ----
// newest first (the keys sort that way). full=true reads every record (used for the CSV export).
async function listAll(env, full) {
  const items = []; let cursor, truncated = false;
  do {
    const r = await env.REQUESTS.list({ prefix: 'req:', cursor, limit: 1000 });
    for (const k of r.keys) {
      if (items.length >= MAX_LIST) { truncated = true; break }
      if (full || !k.metadata) { const v = await env.REQUESTS.get(k.name, 'json'); if (v) items.push(full ? v : summary(v)) } // old records have no metadata yet
      else items.push(k.metadata);
    }
    cursor = r.list_complete || truncated ? undefined : r.cursor;
  } while (cursor);
  return { items, truncated };
}

async function admin(req, env, url) {
  if (!env.ADMIN_PASSWORD) return json({ error: 'ADMIN_PASSWORD is not set' }, 503);
  if (url.pathname === '/api/login' && req.method === 'POST') {
    const k = 'rl:login:' + await who(req), all = 'rl:login:all:' + Math.floor(Date.now() / 36e5);
    if (+(await env.REQUESTS.get(k) || 0) >= 8 || +(await env.REQUESTS.get(all) || 0) >= 60) return json({ error: 'Too many tries. Wait a while.' }, 429);
    let pw = ''; try { pw = String((await req.json()).password ?? '') } catch {}
    if (!same(await sha(pw), await sha(env.ADMIN_PASSWORD))) { await Promise.all([hit(env, k, 900), hit(env, all, 3600)]); return json({ error: 'Wrong password' }, 401) }
    await env.REQUESTS.delete(k);
    return json({ token: await mint(env) });
  }
  if (!await authed(req, env)) return json({ error: 'Not signed in' }, 401);

  if (url.pathname === '/api/requests' && req.method === 'GET') return json(await listAll(env, url.searchParams.get('full') === '1'));
  const m = url.pathname.match(/^\/api\/(requests|file)\/([\w-]+)$/);
  if (!m) return json({ error: 'Not found' }, 404);
  const id = m[2];

  if (m[1] === 'file' && req.method === 'GET') {
    const { value, metadata } = await env.REQUESTS.getWithMetadata('img:' + id, 'arrayBuffer');
    if (!value) return json({ error: 'No file' }, 404);
    return new Response(value, { headers: { 'content-type': metadata.type, 'content-disposition': 'inline', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, no-store' } });
  }
  if (m[1] === 'requests' && req.method === 'GET') {
    const rec = await env.REQUESTS.get('req:' + id, 'json');
    return rec ? json(rec) : json({ error: 'Not found' }, 404);
  }
  if (m[1] === 'requests' && req.method === 'PATCH') {
    const rec = await env.REQUESTS.get('req:' + id, 'json');
    if (!rec) return json({ error: 'Not found' }, 404);
    let b = {}; try { b = await req.json() } catch {}
    if (b.status !== undefined) { if (!STATUSES.includes(b.status)) return json({ error: 'Bad status' }, 400); rec.status = b.status }
    if (b.note !== undefined) rec.note = String(b.note).slice(0, 2000);
    await saveRec(env, rec);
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
    if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404, headers: { 'x-robots-tag': 'noindex' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors(req, env), 'access-control-max-age': '86400' } });
    if (url.pathname === '/api/submit') return req.method === 'POST' ? submit(req, env) : json({ error: 'Not found' }, 404);
    const r = await admin(req, env, url), h = new Headers(r.headers);
    for (const [k, v] of Object.entries(cors(req, env))) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  },
};
