// Pocketback landing page + waitlist API. No dependencies; Node 18+.
//
// Environment variables (all optional except RESEND_API_KEY for the waitlist to save):
//   RESEND_API_KEY      Resend API key
//   RESEND_SEGMENT_ID   Resend segment (audience) to add waitlist contacts to
//   NOTIFY_EMAIL        Where to send a "new signup" email (e.g. your inbox)
//   FROM_EMAIL          Verified sender, e.g. "Pocketback <hello@pocketback.app>"
//   PORT                Set automatically by Render

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const ROUTES = { '/': 'index.html', '/privacy': 'privacy.html', '/terms': 'terms.html', '/support': 'support.html' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Simple per-IP rate limit: 5 signups per 10 minutes.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

async function resend(pathname, body) {
  const res = await fetch('https://api.resend.com' + pathname, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`Resend ${pathname} ${res.status}: ${await res.text()}`);
  return res.json();
}

async function addToWaitlist(email, variant) {
  console.log(`[waitlist] ${new Date().toISOString()} ${email}`);
  console.log(`[ab] signup ${variant}`);
  if (!process.env.RESEND_API_KEY) return;

  const contact = { email, unsubscribed: false };
  if (process.env.RESEND_SEGMENT_ID) contact.segments = [{ id: process.env.RESEND_SEGMENT_ID }];
  try { await resend('/contacts', contact); }
  catch (e) { console.error('[waitlist] contact save failed:', e.message); }

  if (process.env.NOTIFY_EMAIL && process.env.FROM_EMAIL) {
    try {
      await resend('/emails', {
        from: process.env.FROM_EMAIL,
        to: process.env.NOTIFY_EMAIL,
        subject: `New Pocketback signup (headline ${variant.toUpperCase()}): ${email}`,
        text: `${email} joined the Pocketback waitlist after seeing headline ${variant.toUpperCase()}.`
      });
    } catch (e) { console.error('[waitlist] notify failed:', e.message); }
  }
}

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'Content-Type': type,
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'POST' && url.pathname === '/api/waitlist') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 2000) req.destroy(); });
    req.on('end', async () => {
      try {
        const { email = '', company = '', variant: v = '' } = JSON.parse(raw || '{}');
        const variant = ['a', 'b'].includes(v) ? v : 'unknown';
        if (company) return send(res, 200, '{"ok":true}'); // honeypot: bots fill hidden field
        const clean = String(email).trim().toLowerCase();
        if (!EMAIL_RE.test(clean) || clean.length > 254) return send(res, 400, '{"error":"invalid email"}');
        const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
        if (limited(ip)) return send(res, 429, '{"error":"too many requests"}');
        await addToWaitlist(clean, variant);
        send(res, 200, '{"ok":true}');
      } catch {
        send(res, 400, '{"error":"bad request"}');
      }
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/view') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 200) req.destroy(); });
    req.on('end', () => {
      try {
        const { variant: v = '' } = JSON.parse(raw || '{}');
        if (['a', 'b'].includes(v)) console.log(`[ab] view ${v}`);
      } catch {}
      send(res, 204, '');
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');

  const file = ROUTES[url.pathname] || url.pathname.replace(/^\/+/, '');
  const full = path.normalize(path.join(PUBLIC, file));
  if (!full.startsWith(PUBLIC)) return send(res, 404, 'Not found', 'text/plain');
  fs.readFile(full, (err, data) => {
    if (err) return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, home) => send(res, e2 ? 404 : 404, e2 ? 'Not found' : home, 'text/html; charset=utf-8'));
    send(res, 200, data, TYPES[path.extname(full)] || 'application/octet-stream');
  });
});

server.listen(PORT, () => console.log(`Pocketback site on :${PORT}`));
