// Run with: npm test. Uses an in-memory stand-in for KV, no Cloudflare account needed.
import assert from 'node:assert/strict';
import worker from './worker.js';

class KV {
  m = new Map();
  async get(k, t) { const e = this.m.get(k); if (!e) return null; return t === 'json' ? JSON.parse(e.v) : t === 'arrayBuffer' ? e.v : String(e.v) }
  async getWithMetadata(k, t) { const e = this.m.get(k); return { value: e ? await this.get(k, t) : null, metadata: e?.meta ?? null } }
  async put(k, v, o = {}) { assert((o.metadata ? JSON.stringify(o.metadata).length : 0) <= 1024, 'metadata over 1024 bytes'); this.m.set(k, { v, meta: o.metadata, ttl: o.expirationTtl }) }
  async delete(k) { this.m.delete(k) }
  async list({ prefix }) { return { keys: [...this.m.keys()].filter(k => k.startsWith(prefix)).sort().map(name => ({ name, metadata: this.m.get(name).meta })), list_complete: true } }
}
const env = { REQUESTS: new KV(), ADMIN_PASSWORD: 'test-password', ALLOWED_ORIGINS: 'https://site.test', RETENTION_DAYS: '0' };
const call = (path, opt = {}) => worker.fetch(new Request('http://x' + path, opt), env);
const form = (o, file) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); if (file) f.append('attachment', file); return f };
const ORI = { origin: 'https://site.test' };
const post = (o, file, h = ORI) => call('/api/submit', { method: 'POST', headers: h, body: form(o, file) });
const inquiry = { Type: 'Inquiry', Name: 'Test Person', email: 't@example.com', 'Instagram/Discord': '@test.person', Message: 'Hi =HYPERLINK("x") <script>', 'Privacy consent': 'yes' };
const claim = { Type: 'Code discount claim', 'Order number': '#1234', Contact: '@claimer', 'Privacy consent': 'yes' };

// submitting
assert.equal((await post(inquiry, new File([new Uint8Array(2048)], 's.png', { type: 'image/png' }))).status, 200);
assert.equal((await post(claim)).status, 200);
assert.equal((await post({ ...inquiry, 'Privacy consent': 'no' })).status, 400, 'consent is required');
assert.equal((await post({ ...inquiry, email: 'nope' })).status, 400, 'bad email');
assert.equal((await post(inquiry, new File(['x'], 'x.txt', { type: 'text/plain' }))).status, 400, 'only images and PDFs');
assert.equal((await post({ Type: 'Inquiry', Name: 'x' })).status, 400, 'missing fields');
const before = [...env.REQUESTS.m.keys()].filter(k => k.startsWith('req:')).length;
assert.equal((await post({ website: 'spam' })).status, 200); // honeypot looks like success but stores nothing
assert.equal([...env.REQUESTS.m.keys()].filter(k => k.startsWith('req:')).length, before);

// cors: only the allowed site gets a header
assert.equal((await call('/api/submit', { method: 'OPTIONS', headers: ORI })).headers.get('access-control-allow-origin'), 'https://site.test');
assert.equal((await call('/api/submit', { method: 'OPTIONS', headers: { origin: 'https://evil.test' } })).headers.get('access-control-allow-origin'), null);

// admin needs the password and a valid token
assert.equal((await call('/api/requests')).status, 401);
assert.equal((await call('/api/login', { method: 'POST', body: JSON.stringify({ password: 'nope' }) })).status, 401);
const { token } = await (await call('/api/login', { method: 'POST', body: JSON.stringify({ password: 'test-password' }) })).json();
const A = { authorization: 'Bearer ' + token };
assert.equal((await call('/api/requests', { headers: { authorization: 'Bearer ' + token + 'x' } })).status, 401, 'tampered token');

// list comes from metadata; the full record only on request
const list = await (await call('/api/requests', { headers: A })).json();
assert.equal(list.items.length, 2);
assert.equal(list.items[0].type, 'inquiry' === list.items[0].type ? 'inquiry' : 'claim');
const inq = list.items.find(r => r.type === 'inquiry');
assert.equal(inq.file, true); assert.equal(inq.message, undefined, 'list holds a short msg only');
const full = await (await call('/api/requests/' + inq.id, { headers: A })).json();
assert.match(full.message, /HYPERLINK/);
const file = await call('/api/file/' + inq.id, { headers: A });
assert.equal(file.headers.get('content-type'), 'image/png'); assert.equal((await file.arrayBuffer()).byteLength, 2048);
assert.equal((await call('/api/file/' + inq.id)).status, 401);

// update and delete
assert.equal((await call('/api/requests/' + inq.id, { method: 'PATCH', headers: A, body: JSON.stringify({ status: 'bogus' }) })).status, 400);
await call('/api/requests/' + inq.id, { method: 'PATCH', headers: A, body: JSON.stringify({ status: 'contacted', note: 'called' }) });
const again = (await (await call('/api/requests', { headers: A })).json()).items.find(r => r.id === inq.id);
assert.equal(again.status, 'contacted'); assert.equal(again.note, true);
await call('/api/requests/' + inq.id, { method: 'DELETE', headers: A });
assert.equal(await env.REQUESTS.get('img:' + inq.id), null, 'screenshot is deleted with the request');

// long text still fits KV's 1 KB metadata limit
assert.equal((await post({ ...inquiry, Name: 'é'.repeat(120), Message: '😀'.repeat(2000) })).status, 200);

// lockout: 8 bad tries from one address, then even the right password waits
const ip = { 'cf-connecting-ip': '9.9.9.9' };
for (let i = 0; i < 8; i++) await call('/api/login', { method: 'POST', headers: ip, body: JSON.stringify({ password: 'bad' }) });
assert.equal((await call('/api/login', { method: 'POST', headers: ip, body: JSON.stringify({ password: 'test-password' }) })).status, 429);

// retention sets an expiry
env.RETENTION_DAYS = '30'; await post({ ...claim, 'Order number': '#7' });
assert.ok([...env.REQUESTS.m.entries()].some(([k, e]) => k.startsWith('req:') && e.ttl > 29 * 86400 && e.ttl <= 30 * 86400));
console.log('all checks passed');
