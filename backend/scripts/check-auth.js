// Self-check for the admin gate: node scripts/check-auth.js
const assert = require('assert');
process.env.ADMIN_PASSKEY = 'test-passkey';
const { router, requireAdmin } = require('../routes/admin');

const call = (method, path, auth) => {
  let status = 200;
  let passed = false;
  const req = { method, path, get: () => auth };
  const res = { status(s) { status = s; return this; }, json() { return this; } };
  requireAdmin(req, res, () => { passed = true; });
  return passed ? 'pass' : status;
};

// Public site traffic
assert.strictEqual(call('GET', '/profile'), 'pass');
assert.strictEqual(call('GET', '/media'), 'pass');
assert.strictEqual(call('GET', '/health'), 'pass');
assert.strictEqual(call('POST', '/contact'), 'pass');
assert.strictEqual(call('POST', '/admin/login'), 'pass');

// Locked without token: contact submissions (PII), writes, uploads
assert.strictEqual(call('GET', '/contacts'), 401);
assert.strictEqual(call('GET', '/contact'), 401);
assert.strictEqual(call('GET', '/contacts/export'), 401);
assert.strictEqual(call('PUT', '/profile'), 401);
assert.strictEqual(call('DELETE', '/media/abc'), 401);
assert.strictEqual(call('POST', '/upload/cloudinary'), 401);
assert.strictEqual(call('POST', '/media'), 401);
assert.strictEqual(call('GET', '/profilex'), 401);

// Token from login unlocks; a wrong token does not
const loginHandler = router.stack.find(l => l.route && l.route.path === '/login').route.stack[0].handle;
let token;
loginHandler({ body: { passkey: 'test-passkey' } }, { json: d => { token = d.token; }, status() { return this; } });
assert.ok(token);
assert.strictEqual(call('GET', '/contacts', `Bearer ${token}`), 'pass');
assert.strictEqual(call('DELETE', '/media/abc', `Bearer ${token}`), 'pass');
assert.strictEqual(call('GET', '/contacts', 'Bearer wrong'), 401);

console.log('auth gate: all checks passed');
