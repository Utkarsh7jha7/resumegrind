// ResumeGrind: one file, zero dependencies (Node's built-in http module only).
// It (1) serves the pages, (2) serves the GSAP code from gsap-animations.js as /app.js and /login.js,
// and (3) provides the contact, login and signup APIs.
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

try { process.loadEnvFile(); } catch {} // reads .env if present (Node 20.12+)
const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';

// ResumeGrind animations (GSAP): written in gsap-animations.js, sent to the browser as text
const { clientAnimations, clientNav, loginAnimations } = require('./gsap-animations');

const APP_JS = '(' + clientAnimations.toString() + ')();\n(' + clientNav.toString() + ')();';
const LOGIN_JS = '(' + loginAnimations.toString() + ')();';

/* ------------------------------------------------------------------ *
 * CONTACT API
 * ------------------------------------------------------------------ */
const DATA_FILE = path.join(__dirname, 'data', 'messages.json');
let writeQueue = Promise.resolve();

async function readMessages() {
  try { return JSON.parse(await fsp.readFile(DATA_FILE, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
function saveMessage(entry) {
  const run = async () => {
    const rows = await readMessages();
    const row = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...entry };
    rows.push(row);
    await fsp.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fsp.writeFile(DATA_FILE, JSON.stringify(rows, null, 2));
    return row;
  };
  const result = writeQueue.then(run);
  writeQueue = result.catch(() => {});
  return result;
}

// Rate limit per IP per 15 minutes. Each "bucket" is counted separately.
const buckets = {};
function tooMany(ip, bucket = 'contact', max = 5) {
  const hits = (buckets[bucket] = buckets[bucket] || new Map());
  const now = Date.now(), win = 15 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < win);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}

function readJson(req, limit = 10 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0, data = '';
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('Too large'), { status: 413 })); req.destroy(); return; }
      data += c;
    });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

function validate(b) {
  const name = String(b.name || '').trim();
  const email = String(b.email || '').trim();
  const message = String(b.message || '').trim();
  if (name.length < 2 || name.length > 80) return { error: 'Please enter your name' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return { error: 'Please enter a valid email' };
  if (message.length < 10) return { error: 'Message should be at least 10 characters' };
  if (message.length > 2000) return { error: 'Message is too long (2000 characters max)' };
  return { value: { name, email, message } };
}

function isAdmin(req) {
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const real = Buffer.from(ADMIN_TOKEN);
  return real.length > 0 && given.length === real.length && crypto.timingSafeEqual(given, real);
}

/* ------------------------------------------------------------------ *
 * ACCOUNTS + SESSIONS
 * Users live in data/users.json with scrypt-hashed passwords.
 * A login sets a signed, HttpOnly cookie ("sid") that the browser sends back.
 * ------------------------------------------------------------------ */
const USERS_FILE = path.join(__dirname, 'data', 'users.json');
const SESSION_DAYS = 7;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
let userQueue = Promise.resolve();

async function readUsers() {
  try { return JSON.parse(await fsp.readFile(USERS_FILE, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}

// Returns the new user, or null if the username is already taken
function addUser(user) {
  const run = async () => {
    const users = await readUsers();
    if (users.some((u) => u.username.toLowerCase() === user.username.toLowerCase())) return null;
    users.push(user);
    await fsp.mkdir(path.dirname(USERS_FILE), { recursive: true });
    await fsp.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
    return user;
  };
  const result = userQueue.then(run);
  userQueue = result.catch(() => {});
  return result;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return salt + ':' + key.toString('hex');
}

async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const key = await scrypt(password, salt, 64);
  const known = Buffer.from(hash, 'hex');
  return known.length === key.length && crypto.timingSafeEqual(known, key);
}

function sign(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}

function makeToken(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, e: Date.now() + SESSION_DAYS * 864e5 })).toString('base64url');
  return payload + '.' + sign(payload);
}

// Returns the logged-in username from the cookie, or null
function readSession(req) {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '');
  if (!match) return null;
  const [payload, sig] = match[1].split('.');
  if (!payload || !sig) return null;
  const given = Buffer.from(sig);
  const real = Buffer.from(sign(payload));
  if (given.length !== real.length || !crypto.timingSafeEqual(given, real)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.e > Date.now() ? data.u : null;
  } catch { return null; }
}

function sessionCookie(req, token, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function validateAccount(b) {
  const username = String(b.username || '').trim();
  const password = String(b.password || '');
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return { error: 'Username must be 3 to 20 letters, numbers or underscores' };
  if (password.length < 6 || password.length > 100) return { error: 'Password must be at least 6 characters' };
  return { value: { username, password } };
}

/* ------------------------------------------------------------------ *
 * SERVER
 * ------------------------------------------------------------------ */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json' };
const PUBLIC = path.join(__dirname, 'public');

function send(res, status, body, type = 'application/json', extra = {}) {
  res.writeHead(status, {
    ...extra,
    ...(type === 'application/json' ? { 'Cache-Control': 'no-store' } : {}),
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'",
  });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;

    if (pathname === '/api/health') return send(res, 200, { ok: true });

    if (pathname === '/api/contact' && req.method === 'POST') {
      if (tooMany(ip)) return send(res, 429, { error: 'Too many messages. Please try again in a few minutes.' });
      const body = await readJson(req);
      if (body.website) return send(res, 200, { ok: true }); // spam trap: bots fill hidden fields
      const { error, value } = validate(body);
      if (error) return send(res, 400, { error });
      const saved = await saveMessage({ ...value, ip });
      return send(res, 201, { ok: true, id: saved.id });
    }

    if (pathname === '/api/contact' && req.method === 'GET') {
      if (!isAdmin(req)) return send(res, 401, { error: 'Unauthorized' });
      return send(res, 200, await readMessages());
    }

    if (pathname === '/api/signup' && req.method === 'POST') {
      if (tooMany(ip, 'auth', 10)) return send(res, 429, { error: 'Too many attempts. Please try again in a few minutes.' });
      const { error, value } = validateAccount(await readJson(req));
      if (error) return send(res, 400, { error });
      const created = await addUser({
        username: value.username,
        password: await hashPassword(value.password),
        createdAt: new Date().toISOString(),
      });
      if (!created) return send(res, 409, { error: 'That username is already taken' });
      const cookie = sessionCookie(req, makeToken(value.username), SESSION_DAYS * 86400);
      return send(res, 201, { ok: true, username: value.username }, 'application/json', { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/login' && req.method === 'POST') {
      if (tooMany(ip, 'auth', 10)) return send(res, 429, { error: 'Too many attempts. Please try again in a few minutes.' });
      const body = await readJson(req);
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = (await readUsers()).find((u) => u.username.toLowerCase() === username);
      if (!user || !(await checkPassword(password, user.password))) {
        return send(res, 401, { error: 'Wrong username or password' });
      }
      const cookie = sessionCookie(req, makeToken(user.username), SESSION_DAYS * 86400);
      return send(res, 200, { ok: true, username: user.username }, 'application/json', { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/logout' && req.method === 'POST') {
      return send(res, 200, { ok: true }, 'application/json', { 'Set-Cookie': sessionCookie(req, '', 0) });
    }

    if (pathname === '/api/me' && req.method === 'GET') {
      return send(res, 200, { username: readSession(req) });
    }

    if (pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found' });

    // The animation file lives in this file, not on disk
    if (pathname === '/app.js') return send(res, 200, APP_JS, MIME['.js']);
    if (pathname === '/login.js') return send(res, 200, LOGIN_JS, MIME['.js']);

    // Static files from /public
    const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'Forbidden' });
    try {
      const data = await fsp.readFile(file);
      return send(res, 200, data, MIME[path.extname(file)] || 'application/octet-stream');
    } catch { return send(res, 404, { error: 'Not found' }); }
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    send(res, status, { error: status === 500 ? 'Something went wrong. Please try again.' : err.message });
  }
});

server.listen(PORT, () => console.log(`ResumeGrind running on http://localhost:${PORT}`));