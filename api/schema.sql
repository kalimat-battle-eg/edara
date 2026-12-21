-- edara-api — هيكل قاعدة البيانات (D1 / SQLite)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT,
  role TEXT NOT NULL, teacher_id TEXT, pass_hash TEXT NOT NULL,
  created_at TEXT, active INTEGER DEFAULT 1);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT, expires_at TEXT,
  last_used_at TEXT);
-- ملاحظة: الجلسة بتنتهي بعد ٣٠ يوم كحد أقصى، أو بعد ٧ أيام خمول (last_used_at).

CREATE TABLE IF NOT EXISTS records (
  tbl TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, updated_at TEXT,
  PRIMARY KEY (tbl, id));

CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY, user_id TEXT, action TEXT, detail TEXT, at TEXT);

CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);

-- الشواهد: كل حذف بيتسجل هنا (tbl + rowId) عشان ميرجعش من جهاز تاني
-- بتتخزن كصفوف في records بـ tbl='deletions'، مش جدول منفصل.

-- حماية محاولات الدخول
CREATE TABLE IF NOT EXISTS login_attempts (
  username TEXT NOT NULL, ip TEXT NOT NULL, count INTEGER DEFAULT 0,
  first_at TEXT, locked_until TEXT, PRIMARY KEY (username, ip));
