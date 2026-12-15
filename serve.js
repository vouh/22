// 22 backend: serves the website and a small JSON API.
// Run: node serve.js  →  http://localhost:2222
//
// Local mode (until Firebase is connected): any email + password signs in.
// Each user's data is a file in data/users/<uid>.json.
//
//   POST /api/login   { email, password } → { uid, email, token }
//   POST /api/logout  (Bearer token)      → 204
//   GET  /api/data    (Bearer token)      → { state } | 404
//   PUT  /api/data    (Bearer token)      { state } → 204
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 2222;
const HOST = process.env.HOST || '127.0.0.1'; // this computer only
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const USERS = path.join(DATA, 'users');
const SESSIONS_FILE = path.join(DATA, 'sessions.json');
const PRIVATE = new Set(['serve.js', 'seed-user.js', 'start.bat', 'firestore.rules']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg'
};

fs.mkdirSync(USERS, { recursive: true });
let sessions = {};
try { sessions = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8')); } catch { /* first run */ }
const saveSessions = () => fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2));

function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

function send(res, status, body) {
  if (body === undefined) { res.writeHead(status); return res.end(); }
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
const fail = (res, status, code, error) => send(res, status, { code, error });

function readBody(req, limit = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('bad json'), { status: 400 })); } });
    req.on('error', reject);
  });
}

function sessionOf(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return token && sessions[token] ? { token, ...sessions[token] } : null;
}

const userFile = (uid) => path.join(USERS, `${uid}.json`);

async function handleApi(req, res, route) {
  if (route === '/api/login' && req.method === 'POST') {
    const { email = '', password = '' } = await readBody(req);
    const clean = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return fail(res, 400, 'local/invalid-email', 'Invalid email');
    if (!password) return fail(res, 400, 'local/missing-password', 'Missing password');
    const uid = crypto.createHash('sha256').update(clean).digest('hex').slice(0, 24);
    const token = crypto.randomBytes(24).toString('hex');
    sessions[token] = { uid, email: clean, createdAt: new Date().toISOString() };
    saveSessions();
    return send(res, 200, { uid, email: clean, token });
  }

  const s = sessionOf(req);
  if (!s) return fail(res, 401, 'local/unauthenticated', 'Sign in first');

  if (route === '/api/logout' && req.method === 'POST') {
    delete sessions[s.token]; saveSessions();
    return send(res, 204);
  }
  if (route === '/api/data' && req.method === 'GET') {
    if (!fs.existsSync(userFile(s.uid))) return fail(res, 404, 'local/no-data', 'No data yet');
    return send(res, 200, JSON.parse(fs.readFileSync(userFile(s.uid), 'utf8')));
  }
  if (route === '/api/data' && req.method === 'PUT') {
    const { state } = await readBody(req);
    if (!state || typeof state !== 'object') return fail(res, 400, 'local/bad-state', 'Missing state');
    writeAtomic(userFile(s.uid), JSON.stringify({ email: s.email, updatedAt: new Date().toISOString(), state }));
    return send(res, 204);
  }
  return fail(res, 404, 'local/not-found', 'Unknown API route');
}

function serveStatic(req, res, route) {
  const file = path.join(ROOT, route === '/' ? 'index.html' : route);
  const rel = path.relative(ROOT, file);
  if (rel.startsWith('..') || rel.split(path.sep)[0] === 'data' || PRIVATE.has(rel)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

http.createServer(async (req, res) => {
  const route = decodeURIComponent(req.url.split('?')[0]);
  if (!route.startsWith('/api/')) return serveStatic(req, res, route);
  try { await handleApi(req, res, route); }
  catch (err) { console.error(err); fail(res, err.status || 500, 'local/server-error', err.message); }
}).listen(PORT, HOST, () => console.log(`22 is running → http://localhost:${PORT}`));
