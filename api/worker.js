/**
 * edara-api — نظام إدارة الأكاديمية (الخادم)
 * Cloudflare Worker + D1. مستقل تمامًا عن أي مشروع آخر.
 */

const TABLES = [
  'students', 'teachers', 'groups', 'attendance', 'teacherEvals', 'studentEvals',
  'payments', 'hifz', 'plans', 'complaints', 'makeup', 'initialAssessments',
  'parentLogs', 'certificates', 'dismissedAlerts', 'deletions'
];


const BUILD_ID = 'edara-2026-12-22-0133-5075244';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT,
     role TEXT NOT NULL, teacher_id TEXT, pass_hash TEXT NOT NULL,
     created_at TEXT, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT, expires_at TEXT, last_used_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS records (
     tbl TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, updated_at TEXT,
     PRIMARY KEY (tbl, id))`,
  `CREATE TABLE IF NOT EXISTS audit (
     id TEXT PRIMARY KEY, user_id TEXT, action TEXT, detail TEXT, at TEXT)`,
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
     username TEXT NOT NULL, ip TEXT NOT NULL, count INTEGER DEFAULT 0,
     first_at TEXT, locked_until TEXT, PRIMARY KEY (username, ip))`
];

const CORS_ORIGINS = [
  'https://kalimat-battle-eg.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:8080'
];

/* ---------------- أدوات مساعدة ---------------- */
const enc = new TextEncoder();

function json(data, status = 200, origin) {
  const headers = { 'content-type': 'application/json; charset=utf-8' };
  if (origin) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-credentials'] = 'true';
    headers['vary'] = 'Origin';
    headers['access-control-allow-headers'] = 'authorization, content-type';
    headers['access-control-allow-methods'] = 'GET, POST, OPTIONS';
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function originOf(req) {
  const o = req.headers.get('Origin') || '';
  if (CORS_ORIGINS.includes(o)) return o;
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)) return o;
  return '';
}

function hex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return hex(a);
}

async function sha256(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

async function hashPassword(password, saltHex) {
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map(h => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

function nowISO() { return new Date().toISOString(); }

function safeJSON(str, fallback) {
  try { return JSON.parse(str); } catch (e) { return fallback; }
}

/* ---------------- الصلاحيات ---------------- */
function isOwner(u) { return u && u.role === 'owner'; }

function readAllowed(user, tbl) {
  if (!user) return false;
  if (tbl === 'deletions') return true;
  if (user.role === 'owner') return true;
  if (user.role === 'supervisor') return tbl !== 'payments';
  if (user.role === 'accountant') return ['payments', 'students', 'teachers', 'groups'].includes(tbl);
  if (user.role === 'teacher') {
    return ['students', 'groups', 'attendance', 'hifz', 'plans', 'initialAssessments',
      'makeup', 'studentEvals', 'certificates', 'teacherEvals'].includes(tbl);
  }
  return false;
}

function writeAllowed(user, tbl) {
  if (!user) return false;
  if (tbl === 'deletions') return true;
  if (user.role === 'owner') return true;
  if (user.role === 'supervisor') return tbl !== 'payments';
  if (user.role === 'accountant') return tbl === 'payments';
  if (user.role === 'teacher') {
    return ['attendance', 'hifz', 'plans', 'initialAssessments', 'makeup', 'studentEvals'].includes(tbl);
  }
  return false;
}

/** نطاق المعلمة: الطلاب المسندين لها فقط */
function teacherScope(user, allStudents) {
  const ids = new Set(allStudents.filter(s => s.teacherId === user.teacher_id).map(s => s.id));
  return { studentIds: ids, teacherId: user.teacher_id };
}

function rowVisible(user, tbl, row, ctx) {
  if (tbl === 'deletions') return true;
  if (user.role === 'owner' || user.role === 'supervisor') return true;
  if (user.role === 'accountant') return ['payments', 'students', 'teachers', 'groups'].includes(tbl);
  if (user.role === 'teacher') {
    if (tbl === 'students') return row.teacherId === user.teacher_id;
    if (tbl === 'groups') return row.teacherId === user.teacher_id;
    if (tbl === 'teacherEvals') return row.teacherId === user.teacher_id;
    return ctx.studentIds.has(row.studentId);
  }
  return false;
}

function writeAllowedRow(user, tbl, row, ctx) {
  if (tbl === 'deletions') return { ok: true };
  if (user.role === 'owner' || user.role === 'supervisor') return { ok: tbl !== 'payments' || user.role === 'owner' };
  if (user.role === 'accountant') return { ok: tbl === 'payments' };
  if (user.role === 'teacher') {
    if (!writeAllowed(user, tbl)) return { ok: false, reason: 'role_cannot_write_table' };
    if (tbl === 'makeup') {
      const own = row.teacherId === user.teacher_id || ctx.studentIds.has(row.studentId);
      return own ? { ok: true } : { ok: false, reason: 'out_of_scope' };
    }
    return ctx.studentIds.has(row.studentId) ? { ok: true } : { ok: false, reason: 'out_of_scope' };
  }
  return { ok: false, reason: 'role_cannot_write_table' };
}

function stripFields(user, tbl, row) {
  if (user.role === 'accountant' && tbl === 'students') {
    const allow = ['id', 'name', 'groupId', 'teacherId', 'fee', 'status', 'level', 'subject', 'mode'];
    const out = {};
    allow.forEach(k => { if (k in row) out[k] = row[k]; });
    return out;
  }
  if (user.role === 'accountant' && (tbl === 'teachers' || tbl === 'groups')) {
    const allow = ['id', 'name'];
    const out = {};
    allow.forEach(k => { if (k in row) out[k] = row[k]; });
    return out;
  }
  return row;
}

/* ---------------- قاعدة البيانات ---------------- */
const SCHEMA_MIGRATIONS = [
  'ALTER TABLE sessions ADD COLUMN last_used_at TEXT'
];

async function ensureSchema(env) {
  for (const stmt of SCHEMA) await env.DB.prepare(stmt).run();
  for (const stmt of SCHEMA_MIGRATIONS) {
    try { await env.DB.prepare(stmt).run(); } catch (e) { /* العمود موجود */ }
  }
}

const SESSION_DAYS = 30;      /* الحد الأقصى المطلق لعمر الجلسة */
const IDLE_DAYS = 7;          /* الخمول: قفل تلقائي بعد ٧ أيام من غير استخدام */

async function getUserByToken(env, token) {
  if (!token) return { user: null, error: 'unauthorized' };
  const th = await sha256(token);
  const s = await env.DB.prepare('SELECT * FROM sessions WHERE token_hash = ?').bind(th).first();
  if (!s) return { user: null, error: 'unauthorized' };
  const now = Date.now();
  /* ١) الحد الأقصى المطلق ٣٠ يوم من أول دخول */
  if (s.expires_at && new Date(s.expires_at).getTime() < now) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(th).run();
    return { user: null, error: 'session_expired' };
  }
  /* ٢) الخمول: ٧ أيام من آخر استخدام */
  const lastUsed = new Date(s.last_used_at || s.created_at || 0).getTime();
  if (lastUsed && now - lastUsed > IDLE_DAYS * 24 * 3600 * 1000) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(th).run();
    return { user: null, error: 'session_idle' };
  }
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ? AND active = 1').bind(s.user_id).first();
  if (!u) return { user: null, error: 'unauthorized' };
  await env.DB.prepare('UPDATE sessions SET last_used_at = ? WHERE token_hash = ?').bind(nowISO(), th).run();
  return { user: u, error: null, session: s };
}

async function loadTable(env, tbl) {
  const res = await env.DB.prepare('SELECT id, body FROM records WHERE tbl = ?').bind(tbl).all();
  return (res.results || []).map(r => safeJSON(r.body, null)).filter(Boolean);
}

async function loadAll(env) {
  const out = {};
  for (const t of TABLES) out[t] = await loadTable(env, t);
  return out;
}

async function upsertRow(env, tbl, row) {
  const id = row.id || randomHex(8);
  const body = JSON.stringify(Object.assign({}, row, { id }));
  await env.DB.prepare(
    'INSERT INTO records (tbl, id, body, updated_at) VALUES (?, ?, ?, ?) ' +
    'ON CONFLICT(tbl, id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at'
  ).bind(tbl, id, body, nowISO()).run();
  return id;
}

const MAX_ATTEMPTS = 5;

function lockSecondsFor(count) {
  if (count < MAX_ATTEMPTS) return 0;
  if (count === MAX_ATTEMPTS) return 60;
  if (count === MAX_ATTEMPTS + 1) return 120;
  return 300;
}

async function attemptRow(env, username, ip) {
  return await env.DB.prepare('SELECT * FROM login_attempts WHERE username = ? AND ip = ?')
    .bind(username, ip).first();
}

async function bump(env, username, ip) {
  const row = await attemptRow(env, username, ip);
  const count = (row ? row.count : 0) + 1;
  const lock = lockSecondsFor(count);
  const lockedUntil = lock ? new Date(Date.now() + lock * 1000).toISOString() : null;
  if (row) {
    await env.DB.prepare('UPDATE login_attempts SET count = ?, locked_until = ? WHERE username = ? AND ip = ?')
      .bind(count, lockedUntil, username, ip).run();
  } else {
    await env.DB.prepare('INSERT INTO login_attempts (username, ip, count, first_at, locked_until) VALUES (?, ?, ?, ?, ?)')
      .bind(username, ip, count, nowISO(), lockedUntil).run();
  }
  return { count, lockedUntil, lockSeconds: lock };
}

async function registerFailure(env, username, ip) {
  const perIp = await bump(env, username, ip);
  const perUser = await bump(env, username, '*');
  const lockSeconds = Math.max(perIp.lockSeconds, perUser.lockSeconds);
  const lockedUntil = perUser.lockedUntil && (!perIp.lockedUntil || perUser.lockedUntil > perIp.lockedUntil)
    ? perUser.lockedUntil : perIp.lockedUntil;
  return { count: perIp.count, userCount: perUser.count, lockSeconds, lockedUntil };
}

async function clearFailures(env, username, ip) {
  await env.DB.prepare('DELETE FROM login_attempts WHERE username = ? AND (ip = ? OR ip = ?)')
    .bind(username, ip, '*').run();
}

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
}

async function audit(env, userId, action, detail) {
  await env.DB.prepare('INSERT INTO audit (id, user_id, action, detail, at) VALUES (?, ?, ?, ?, ?)')
    .bind(randomHex(8), userId || '', action, String(detail || '').slice(0, 500), nowISO()).run();
}

/* ---------------- المعالج ---------------- */
export default {
  async fetch(request, env) {
    const origin = originOf(request);
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origin || '*',
          'access-control-allow-headers': 'authorization, content-type',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-max-age': '86400'
        }
      });
    }

    try {
      if (path === '/' || path === '/api/health') {
        return json({ ok: true, service: 'edara-api', build: BUILD_ID, time: nowISO() }, 200, origin);
      }

      /* إعداد أول مرة */
      if (path === '/api/setup' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const setupToken = env.SETUP_TOKEN || '';
        if (!setupToken || body.setupToken !== setupToken) {
          return json({ error: 'bad_setup_token' }, 403, origin);
        }
        await ensureSchema(env);
        const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
        if (count && count.n > 0) return json({ error: 'already_setup' }, 409, origin);
        const username = String(body.username || '').trim().toLowerCase();
        const password = String(body.password || '');
        if (!username || password.length < 8) return json({ error: 'weak_credentials' }, 400, origin);
        const salt = randomHex(16);
        const pass = await hashPassword(password, salt);
        const id = randomHex(8);
        await env.DB.prepare(
          'INSERT INTO users (id, username, name, role, teacher_id, pass_hash, created_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
        ).bind(id, username, body.name || 'صاحبة الأكاديمية', 'owner', null, salt + ':' + pass, nowISO()).run();
        await audit(env, id, 'setup', username);
        return json({ ok: true, userId: id }, 200, origin);
      }

      /* دخول */
      if (path === '/api/login' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const username = String(body.username || '').trim().toLowerCase();
        const password = String(body.password || '');
        const ip = clientIp(request);
        await ensureSchema(env);
        const lockIp = await attemptRow(env, username, ip);
        const lockUser = await attemptRow(env, username, '*');
        const active = [lockIp, lockUser].filter(function (r) { return r && r.locked_until && r.locked_until > nowISO(); });
        if (active.length) {
          const until = active.map(function (r) { return r.locked_until; }).sort().pop();
          const wait = Math.max(1, Math.ceil((new Date(until) - Date.now()) / 1000));
          return json({ error: 'locked', retryAfter: wait, attempts: (lockUser || lockIp || {}).count }, 429, origin);
        }
        const u = await env.DB.prepare('SELECT * FROM users WHERE username = ? AND active = 1').bind(username).first();
        if (!u) {
          const f = await registerFailure(env, username, ip);
          return json({ error: 'bad_credentials', attempts: f.count, retryAfter: f.lockSeconds }, 401, origin);
        }
        const [salt, hash] = String(u.pass_hash).split(':');
        const attempt = await hashPassword(password, salt);
        if (attempt !== hash) {
          const f = await registerFailure(env, username, ip);
          await audit(env, u.id, 'login_failed', username + ' #' + f.count + ' ip=' + ip);
          return json({
            error: f.lockSeconds ? 'locked' : 'bad_credentials',
            attempts: f.count, retryAfter: f.lockSeconds
          }, f.lockSeconds ? 429 : 401, origin);
        }
        await clearFailures(env, username, ip);
        const token = randomHex(32);
        const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
        await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_used_at) VALUES (?, ?, ?, ?, ?)')
          .bind(await sha256(token), u.id, nowISO(), expires, nowISO()).run();
        await audit(env, u.id, 'login', username + ' ip=' + ip);
        return json({
          ok: true, token,
          user: { id: u.id, username: u.username, name: u.name, role: u.role, teacherId: u.teacher_id }
        }, 200, origin);
      }

      const authHeader = request.headers.get('Authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const auth = await getUserByToken(env, token);
      const user = auth.user;

      if (path === '/api/me') {
        if (!user) return json({ error: auth.error || 'unauthorized' }, 401, origin);
        const sess = auth.session || {};
        const idleBase = new Date(sess.last_used_at || sess.created_at || nowISO()).getTime();
        return json({
          ok: true,
          user: { id: user.id, username: user.username, name: user.name, role: user.role, teacherId: user.teacher_id },
          session: {
            idleExpiresAt: new Date(idleBase + IDLE_DAYS * 24 * 3600 * 1000).toISOString(),
            absoluteExpiresAt: sess.expires_at || null,
            idleDays: IDLE_DAYS, maxDays: SESSION_DAYS
          }
        }, 200, origin);
      }

      if (path === '/api/logout' && request.method === 'POST') {
        if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
        return json({ ok: true }, 200, origin);
      }

      if (!user) return json({ error: auth.error || 'unauthorized' }, 401, origin);

      /* قراءة البيانات */
      if (path === '/api/data' && request.method === 'GET') {
        const all = await loadAll(env);
        const ctx = teacherScope(user, all.students);
        const out = {};
        for (const tbl of TABLES) {
          if (!readAllowed(user, tbl)) continue;
          out[tbl] = (all[tbl] || [])
            .filter(r => rowVisible(user, tbl, r, ctx))
            .map(r => stripFields(user, tbl, r));
        }
        return json({ ok: true, tables: out, serverTime: nowISO() }, 200, origin);
      }

      /* كتابة/مزامنة */
      if (path === '/api/push' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body || typeof body.tables !== 'object') return json({ error: 'bad_body' }, 400, origin);
        const all = await loadAll(env);
        const ctx = teacherScope(user, all.students);

        /* ١) الشواهد (deletions): تحقق كامل من الصلاحية قبل أي حذف.
              أي شاهد واحد غير مسموح → الطلب كله يترفض (403) ومفيش أي تغيير. */
        const dels = Array.isArray(body.tables.deletions) ? body.tables.deletions : [];
        const byTable = {};
        dels.forEach(d => {
          if (d && d.tbl) { (byTable[d.tbl] = byTable[d.tbl] || []).push(d); }
        });
        for (const tbl of Object.keys(byTable)) {
          if (!TABLES.includes(tbl) || tbl === 'deletions') {
            return json({ error: 'forbidden', reason: 'unknown_table', tbl }, 403, origin);
          }
          if (!writeAllowed(user, tbl)) {
            return json({ error: 'forbidden', reason: 'role_cannot_delete_table', tbl }, 403, origin);
          }
          const rows = byTable[tbl];
          for (const d of rows) {
            if (!d || !d.rowId) return json({ error: 'bad_request', reason: 'missing_row_id' }, 400, origin);
            const existing = await env.DB.prepare('SELECT body FROM records WHERE tbl = ? AND id = ?').bind(tbl, d.rowId).first();
            if (existing) {
              const row = safeJSON(existing.body, null) || { id: d.rowId };
              const chk = writeAllowedRow(user, tbl, row, ctx);
              if (!chk.ok) {
                return json({ error: 'forbidden', reason: chk.reason || 'out_of_scope', tbl, id: d.rowId }, 403, origin);
              }
            } else if (user.role !== 'owner' && user.role !== 'supervisor') {
              /* السجل مش موجود: الحذف مسموح بس للأدوار اللي بتكتب الجدول بالكامل */
              return json({ error: 'forbidden', reason: 'cannot_delete_missing_row', tbl, id: d.rowId }, 403, origin);
            }
          }
        }

        /* ٢) تنفيذ الحذف بعد التحقق */
        let delCount = 0;
        for (const tbl of Object.keys(byTable)) {
          for (const d of byTable[tbl]) {
            await env.DB.prepare('DELETE FROM records WHERE tbl = ? AND id = ?').bind(tbl, d.rowId).run();
            await upsertRow(env, 'deletions', { id: d.id || ('del-' + tbl + '-' + d.rowId), tbl: tbl, rowId: d.rowId, at: d.at || nowISO() });
            delCount++;
          }
        }
        const tombRows = await loadTable(env, 'deletions');
        const tomb = new Set(tombRows.map(d => d.tbl + '|' + d.rowId));

        const counts = {};
        if (delCount) counts.deletions = delCount;
        const rejected = [];
        for (const tbl of Object.keys(body.tables)) {
          if (tbl === 'deletions') continue;
          if (!TABLES.includes(tbl)) { rejected.push({ tbl, reason: 'unknown_table' }); continue; }
          if (!writeAllowed(user, tbl)) { rejected.push({ tbl, reason: 'role_cannot_write_table' }); continue; }
          const rows = Array.isArray(body.tables[tbl]) ? body.tables[tbl] : [];
          let n = 0;
          for (const row of rows) {
            if (!row || typeof row !== 'object') continue;
            if (row.id && tomb.has(tbl + '|' + row.id)) {
              rejected.push({ tbl, id: row.id, reason: 'deleted_tombstone' });
              continue;
            }
            const check = writeAllowedRow(user, tbl, row, ctx);
            if (!check.ok) { rejected.push({ tbl, id: row.id || null, reason: check.reason }); continue; }
            await upsertRow(env, tbl, row);
            n++;
          }
          counts[tbl] = n;
        }
        await audit(env, user.id, 'push', JSON.stringify(counts));
        return json({ ok: rejected.length === 0, counts, rejected, serverTime: nowISO() }, rejected.length ? 207 : 200, origin);
      }

      /* إدارة المستخدمين — للمالكة فقط */
      if (path === '/api/users' && request.method === 'GET') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const res = await env.DB.prepare('SELECT id, username, name, role, teacher_id, active, created_at FROM users').all();
        return json({ ok: true, users: res.results || [] }, 200, origin);
      }

      if (path === '/api/users' && request.method === 'POST') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const body = await request.json().catch(() => ({}));
        const username = String(body.username || '').trim().toLowerCase();
        const role = String(body.role || '');
        if (!username || !['owner', 'supervisor', 'teacher', 'accountant'].includes(role)) {
          return json({ error: 'bad_request' }, 400, origin);
        }
        const existing = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
        if (existing) {
          /* ممنوع تغيير دور حسابك إنتي — يمنع فقدان صلاحيات المالكة بالغلط */
          if (existing.id === user.id && role !== existing.role) {
            return json({ error: 'cannot_change_own_role', current: existing.role }, 400, origin);
          }
          let passHash = existing.pass_hash;
          if (body.password) {
            if (String(body.password).length < 8) return json({ error: 'weak_password' }, 400, origin);
            const salt = randomHex(16);
            passHash = salt + ':' + await hashPassword(String(body.password), salt);
          }
          await env.DB.prepare('UPDATE users SET name = ?, role = ?, teacher_id = ?, pass_hash = ?, active = ? WHERE id = ?')
            .bind(body.name || existing.name, role, body.teacherId || null, passHash,
              body.active === false ? 0 : 1, existing.id).run();
          await audit(env, user.id, 'user_update', username + ':' + role);
          return json({ ok: true, userId: existing.id, updated: true }, 200, origin);
        }
        if (!body.password || String(body.password).length < 8) return json({ error: 'weak_password' }, 400, origin);
        const salt = randomHex(16);
        const pass = await hashPassword(String(body.password), salt);
        const id = randomHex(8);
        await env.DB.prepare(
          'INSERT INTO users (id, username, name, role, teacher_id, pass_hash, created_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
        ).bind(id, username, body.name || username, role, body.teacherId || null, salt + ':' + pass, nowISO()).run();
        await audit(env, user.id, 'user_create', username + ':' + role);
        return json({ ok: true, userId: id, created: true }, 200, origin);
      }

      /* حذف حساب (للمالكة) — للحسابات التجريبية بعد المراجعة */
      if (path === '/api/users/delete' && request.method === 'POST') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const body = await request.json().catch(() => ({}));
        const uid = String(body.userId || '');
        if (!uid) return json({ error: 'bad_request' }, 400, origin);
        if (uid === user.id) return json({ error: 'cannot_delete_self' }, 400, origin);
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid).run();
        const r = await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(uid).run();
        await audit(env, user.id, 'user_delete', uid);
        return json({ ok: true, removed: (r.meta && r.meta.changes) || 0 }, 200, origin);
      }

      /* إحصاءات قاعدة البيانات (للمالكة) */
      if (path === '/api/stats' && request.method === 'GET') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const counts = {};
        for (const t of TABLES) {
          const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM records WHERE tbl = ?').bind(t).first();
          counts[t] = r ? r.n : 0;
        }
        const users = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
        const sessions = await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions').first();
        const attempts = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts').first();
        const auditN = await env.DB.prepare('SELECT COUNT(*) AS n FROM audit').first();
        return json({
          ok: true, records: counts,
          users: users ? users.n : 0, sessions: sessions ? sessions.n : 0,
          loginAttemptRows: attempts ? attempts.n : 0, auditRows: auditN ? auditN.n : 0,
          serverTime: nowISO()
        }, 200, origin);
      }

      /* سجل محاولات الدخول (للمالكة) */
      if (path === '/api/audit' && request.method === 'GET') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const res = await env.DB.prepare(
          "SELECT user_id, action, detail, at FROM audit WHERE action IN ('login','login_failed','user_create','user_update','restore','push') ORDER BY at DESC LIMIT 100"
        ).all();
        return json({ ok: true, events: res.results || [] }, 200, origin);
      }

      /* الجلسات النشطة (للمالكة) */
      if (path === '/api/sessions' && request.method === 'GET') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const res = await env.DB.prepare(
          'SELECT s.user_id, u.username, u.name, COUNT(*) AS n, MAX(s.created_at) AS last_created, MAX(s.expires_at) AS expires_at ' +
          'FROM sessions s LEFT JOIN users u ON u.id = s.user_id GROUP BY s.user_id'
        ).all();
        return json({ ok: true, sessions: res.results || [] }, 200, origin);
      }

      /* إلغاء جلسات حساب (للمالكة) */
      if (path === '/api/revoke-sessions' && request.method === 'POST') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const body = await request.json().catch(() => ({}));
        const uid = String(body.userId || '');
        if (!uid) return json({ error: 'bad_request' }, 400, origin);
        const r = await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid).run();
        await audit(env, user.id, 'revoke_sessions', uid);
        return json({ ok: true, removed: (r.meta && r.meta.changes) || 0 }, 200, origin);
      }

      /* نسخة احتياطية كاملة */
      if (path === '/api/backup' && request.method === 'GET') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const tables = await loadAll(env);
        const users = await env.DB.prepare('SELECT id, username, name, role, teacher_id, active FROM users').all();
        return json({ ok: true, exportedAt: nowISO(), tables, users: users.results || [] }, 200, origin);
      }

      /* استرجاع كامل */
      if (path === '/api/restore' && request.method === 'POST') {
        if (!isOwner(user)) return json({ error: 'forbidden' }, 403, origin);
        const body = await request.json().catch(() => null);
        if (!body || !body.tables) return json({ error: 'bad_body' }, 400, origin);
        await env.DB.prepare('DELETE FROM records').run();
        const counts = {};
        for (const tbl of TABLES) {
          const rows = Array.isArray(body.tables[tbl]) ? body.tables[tbl] : [];
          for (const row of rows) await upsertRow(env, tbl, row);
          counts[tbl] = rows.length;
        }
        await audit(env, user.id, 'restore', JSON.stringify(counts));
        return json({ ok: true, counts }, 200, origin);
      }

      return json({ error: 'not_found', path }, 404, origin);
    } catch (e) {
      return json({ error: 'server_error', message: String(e && e.message || e) }, 500, origin);
    }
  }
};
