const express = require('express');
const crypto = require('crypto');
const router = express.Router();

// No default: if ADMIN_PASSKEY is unset, admin login and all admin routes stay locked.
const ADMIN_PASSKEY = process.env.ADMIN_PASSKEY || '';

// ponytail: stateless token = HMAC(passkey); it never expires and is revoked only by changing ADMIN_PASSKEY.
// Upgrade path: signed tokens with an expiry (e.g. HMAC over "admin:<exp>") if sessions need to time out.
const adminToken = () => crypto.createHmac('sha256', ADMIN_PASSKEY).update('sk-admin-v1').digest('hex');

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Public: site reads (health/profile/media) and the contact form + login POSTs. Everything else needs the token.
function requireAdmin(req, res, next) {
  const p = req.path;
  const isPublic =
    (req.method === 'GET' && /^\/(health|profile|media)(\/|$)/.test(p)) ||
    (req.method === 'POST' && /^\/(contact|admin\/login)\/?$/.test(p));
  if (isPublic) return next();

  const token = (req.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (ADMIN_PASSKEY && token && safeEqual(token, adminToken())) return next();
  return res.status(401).json({ success: false, error: 'Admin authentication required.' });
}

// POST /api/admin/login
router.post('/login', (req, res) => {
  const { passkey } = req.body || {};
  if (ADMIN_PASSKEY && passkey && safeEqual(passkey, ADMIN_PASSKEY)) {
    return res.json({
      success: true,
      message: 'Authentication successful. Executive privileges granted.',
      token: adminToken(),
      user: {
        name: 'Dr. Shubham Keshri',
        role: 'Executive Administrator'
      }
    });
  }
  return res.status(401).json({
    success: false,
    error: 'Invalid Executive Passkey. Access restricted to authorized personnel.'
  });
});

module.exports = { router, requireAdmin };
